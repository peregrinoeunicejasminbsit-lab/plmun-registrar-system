
/* ==========================================
   PLMUN REGISTRAR JAVASCRIPT
   Supabase-connected login foundation
========================================== */
const client = window.supabaseClient;

/* ==========================================
   LOGIN
========================================== */

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const role = document.getElementById("role").value;
        const username = document.getElementById("username").value.trim();
        const password = document.getElementById("password").value;
        const message = document.getElementById("loginMessage");

        if (!message) return;

        if (!supabaseClient) {
            message.textContent =
                "System connection unavailable. Please refresh the page.";
            message.style.color = "#dc3545";
            return;
        }

        if (!role || !username || !password) {
            message.textContent =
                "Please complete all login fields.";
            message.style.color = "#dc3545";
            return;
        }

        if (role === "student") {
            window.location.href = "../student/index.html";
            return;
        }

        if (role === "admin") {
            message.textContent =
                "Admin authentication has not been configured yet.";
            message.style.color = "#dc3545";
            return;
        }

        if (role !== "staff") {
            message.textContent = "Invalid account type.";
            message.style.color = "#dc3545";
            return;
        }

        message.textContent = "Signing in...";
        message.style.color = "#006633";

        try {
            // Authenticate through Supabase Auth.
            // The username field must contain the staff email.
            const { data, error } =
                await supabaseClient.auth.signInWithPassword({
                    email: username,
                    password: password
                });

            if (error) {
                throw error;
            }

            // Find the staff record belonging to this email.
            const { data: staff, error: staffError } =
                await supabaseClient
                    .from("tbl_staff")
                    .select("staff_ID, staff_email, staff_role, staff_status")
                    .eq("staff_email", data.user.email)
                    .maybeSingle();

            if (staffError) {
                throw staffError;
            }

            if (!staff) {
                await supabaseClient.auth.signOut();

                message.textContent =
                    "No staff record is linked to this account.";
                message.style.color = "#dc3545";
                return;
            }

            if (
                !staff.staff_status ||
                staff.staff_status.toLowerCase() !== "active"
            ) {
                await supabaseClient.auth.signOut();

                message.textContent =
                    "This staff account is inactive.";
                message.style.color = "#dc3545";
                return;
            }

            if (
                !staff.staff_role ||
                !["registrar", "staff"].includes(
                    staff.staff_role.toLowerCase()
                )
            ) {
                await supabaseClient.auth.signOut();

                message.textContent =
                    "This account is not authorized for the Registrar portal.";
                message.style.color = "#dc3545";
                return;
            }

            localStorage.setItem("userRole", "staff");
            localStorage.setItem("username", data.user.email);
            localStorage.setItem("staffID", String(staff.staff_ID));

            window.location.href = "dashboard.html";



        } catch (error) {
            console.error("Registrar login error:", {
                code: error.code,
                message: error.message,
                details: error.details,
                hint: error.hint
            });

            message.textContent =
                "Login failed. Check your credentials and staff account setup.";
            message.style.color = "#dc3545";
        }
    });
}


/* ==========================================
   LOGOUT
========================================== */

async function logout() {
    try {
        if (supabaseClient) {
            const { error } = await supabaseClient.auth.signOut();

            if (error) {
                console.error("Logout error:", error);
            }
        }
    } finally {
        localStorage.removeItem("userRole");
        localStorage.removeItem("username");
        localStorage.removeItem("staffID");

        window.location.href = "login.html";
    }
}

/* ==========================================
   REGISTRAR PAGE ACCESS CHECK
========================================== */

const currentPage = window.location.pathname;

const registrarPages = [
    "dashboard.html",
    "appointments.html",
    "appointment-details.html",
    "queue.html",
    "walk-in.html",
    "services.html",
    "reports.html"
];

const isRegistrarPage = registrarPages.some(function (page) {
    return currentPage.endsWith("/" + page);
});

if (isRegistrarPage) {
    (async function checkRegistrarAccess() {
        if (!supabaseClient) {
            window.location.href = "login.html";
            return;
        }

        try {
            const { data, error } =
                await supabaseClient.auth.getUser();

            const user = data?.user;

            if (error || !user) {
                window.location.href = "login.html";
                return;
            }

            const { data: staff, error: staffError } =
                await supabaseClient
                    .from("tbl_staff")
                    .select("staff_ID, staff_role, staff_status")
                    .eq("staff_email", user.email)
                    .maybeSingle();

            if (
                staffError ||
                !staff ||
                !staff.staff_status ||
                staff.staff_status.toLowerCase() !== "active" ||
                !["registrar", "staff"].includes(
                    (staff.staff_role || "").toLowerCase()
                )
            ) {
                await supabaseClient.auth.signOut();
                localStorage.removeItem("userRole");
                localStorage.removeItem("username");
                localStorage.removeItem("staffID");

                window.location.href = "login.html";
                return;
            }

localStorage.setItem("userRole", "staff");
localStorage.setItem("username", user.email);
localStorage.setItem("staffID", String(staff.staff_ID));

// Load dashboard after Registrar access is verified.
if (document.getElementById("todayAppointments")) {
    await loadRegistrarDashboard();
}
        } catch (error) {
            console.error("Registrar access check failed:", error);
            window.location.href = "login.html";
        }
    })();
}


/* ==========================================
   WALK-IN QUEUE
   LOAD ACTIVE SERVICES
========================================== */

async function loadWalkInServices() {
    const serviceSelect = document.getElementById("walkInService");

    if (!serviceSelect || !client) return;

    serviceSelect.innerHTML =
        '<option value="">Loading services...</option>';

    try {
        const { data, error } = await client
            .from("tbl_services")
            .select("service_id, service_name")
            .eq("service_status", "Active")
            .order("service_name", { ascending: true });

        if (error) throw error;

        serviceSelect.innerHTML =
            '<option value="">Select service</option>';

        if (!data || data.length === 0) {
            serviceSelect.innerHTML =
                '<option value="">No active services available</option>';
            return;
        }

        data.forEach(service => {
            const option = document.createElement("option");
            option.value = service.service_id;
            option.textContent = service.service_name;
            serviceSelect.appendChild(option);
        });

    } catch (error) {
        console.error("Could not load services:", error);

        serviceSelect.innerHTML =
            '<option value="">Unable to load services</option>';
    }
}

async function findWalkInStudent() {
    const studentNumber = document
        .getElementById("walkInStudentNumber").value.trim();

    const studentName = document.getElementById("walkInStudentName");
    const message = document.getElementById("walkInMessage");
    const client = window.supabaseClient;

    studentName.value = "";

    if (!studentNumber) return null;

    try {
        const { data, error } = await client
            .from("tbl_student")
            .select("student_ID, student_number, student_firstname, student_lastname")
            .eq("student_number", studentNumber)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            if (message) message.textContent = "Student not found.";
            return null;
        }

        studentName.value =
            `${data.student_firstname || ""} ${data.student_lastname || ""}`.trim();

        if (message) message.textContent = "Student found.";

        return data;
    } catch (error) {
        if (message) message.textContent = "Lookup failed: " + error.message;
        return null;
    }
}

async function generateQueueNumber() {
    const form = document.getElementById("walkInForm");
    const message = document.getElementById("walkInMessage");
    const result = document.getElementById("queueResult");
    const numberDisplay = document.getElementById("queueNumber");
    const serviceSelect = document.getElementById("walkInService");
    const button = document.getElementById("generateQueueButton");
    const client = window.supabaseClient;
    
    if (!form || !form.reportValidity()) return;

    if (button) button.disabled = true;
    if (result) result.classList.add("hidden");

    try {
        if (!client) {
    throw new Error("Supabase connection unavailable.");
}
        const student = await findWalkInStudent(); 

        if (!student) {
            throw new Error("Enter a valid existing student number.");
        }

        const serviceId = serviceSelect.value;

        if (!serviceId) {
            throw new Error("Select a service.");
        }

        const now = new Date();
        const date = [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, "0"),
            String(now.getDate()).padStart(2, "0")
        ].join("-");

        const time = [
            String(now.getHours()).padStart(2, "0"),
            String(now.getMinutes()).padStart(2, "0"),
            String(now.getSeconds()).padStart(2, "0")
        ].join(":");

        const { data: inserted, error: insertError } = await client
            .from("tbl_appointments")
            .insert({
                student_ID: student.student_ID,
                service_id: Number(serviceId),
                appointment_date: date,
                appointment_time: time,
                queue_type: "walk_in",
                status: "approved"
            })
            .select("appointment_id, queue_number")
            .single();

            if (insertError) throw insertError;

if (inserted.queue_number == null) {
    throw new Error(
        "Walk-in was saved, but no queue number was generated. Please contact the Registrar."
    );
}

        numberDisplay.textContent =
            "W-" + String(inserted.queue_number).padStart(3, "0");

        result.classList.remove("hidden");
        if (message) message.textContent = "Walk-in registered successfully.";

        form.reset();
    } catch (error) {
        console.error("Walk-in registration error:", error);
        if (message) message.textContent =
            "Could not register walk-in: " + error.message;
    } finally {
        if (button) button.disabled = false;
    }
}

if (document.getElementById("walkInForm")) {
    loadWalkInServices();

    document.getElementById("walkInStudentNumber")
        .addEventListener("blur", findWalkInStudent);

    document.getElementById("walkInForm")
        .addEventListener("submit", event => {
            event.preventDefault();
            generateQueueNumber();
        });
}

/* ==========================================
   QUEUE ACTIONS
   DATABASE UPDATES NOT YET WIRED
========================================== */

async function appointmentAction(action) {
    const message = document.getElementById("appointmentMessage");
    const client = window.supabaseClient;

    if (!message) return;

    const appointmentId =
        new URLSearchParams(window.location.search).get("id");

    if (!client) {
        message.textContent = "Supabase connection unavailable.";
        return;
    }

    if (!appointmentId) {
        message.textContent = "Appointment ID is missing.";
        return;
    }

    // Open the reschedule form.
    if (action === "reschedule") {
        const form = document.getElementById("rescheduleForm");

        if (!form) {
            message.textContent = "Reschedule form not found in the HTML.";
            return;
        }

        try {
            const { data: appointment, error } = await client
                .from("tbl_appointments")
                .select("appointment_date, appointment_time, status")
                .eq("appointment_id", appointmentId)
                .maybeSingle();

            if (error) throw error;

            if (!appointment) {
                message.textContent = "Appointment not found.";
                return;
            }
if (!["pending", "approved"].includes(appointment.status)) {
    message.textContent =
        "Only pending or approved appointments can be rescheduled.";
    return;
}

            document.getElementById("newAppointmentDate").value =
                appointment.appointment_date || "";

            document.getElementById("newAppointmentTime").value =
                appointment.appointment_time || "";

            form.hidden = false;
            message.textContent = "";
        } catch (error) {
            console.error("Load schedule error:", error);
            message.textContent =
                "Could not load the current schedule: " + error.message;
        }

        return;
    }

    const allowedActions = {
        approve: {
            status: "approved",
            progress: "Approving appointment...",
            success: "Appointment approved successfully!"
        },
      
    };

    const selectedAction = allowedActions[action];

    if (!selectedAction) {
        message.textContent = "This action is not connected yet.";
        return;
    }

    if (!confirm(`Are you sure you want to ${action} this appointment?`)) {
        return;
    }

    message.textContent = selectedAction.progress;

    

try {
    // 1. Retrieve the appointment using its ID.
    const { data: appointment, error: fetchError } = await client
        .from("tbl_appointments")
        .select("appointment_id, appointment_date, status, queue_number")
        .eq("appointment_id", appointmentId)
        .maybeSingle();

    if (fetchError) throw fetchError;

    if (!appointment) {
        message.textContent = "Appointment not found.";
        return;
    }

    console.log("Appointment retrieved:", appointment);

    // 2. Check whether the appointment is still pending.
    if (String(appointment.status).trim().toLowerCase() !== "pending") {
        message.textContent =
            "This appointment is no longer pending. Current status: " +
            appointment.status;
        return;
    }

    // 3. Check the appointment date before approving.
    if (action === "approve" && !appointment.appointment_date) {
        message.textContent = "Appointment date is missing.";
        return;
    }

    // 4. Update the appointment.
    const { data, error } = await client
        .from("tbl_appointments")
        .update({ status: selectedAction.status })
        .eq("appointment_id", appointmentId)
        .eq("status", appointment.status)
        .select("appointment_id, status, queue_number");

    if (error) throw error;

    if (!data || data.length === 0) {
        message.textContent =
            "No appointment was updated. Check the Supabase UPDATE policy.";
        return;
    }

    // 5. Display the result.
    message.textContent = selectedAction.success;

    if (action === "approve") {
        message.textContent +=
            " Queue number: " + (data[0].queue_number ?? "Not generated");
    }

    const statusElement = document.getElementById("appointmentStatus");

    if (statusElement) {
        statusElement.textContent = data[0].status;
    }

} catch (error) {
    console.error("Appointment action error:", error);
    message.textContent =
        `Could not ${action} appointment: ${error.message}`;
}
}

// SAVE THE NEW APPOINTMENT SCHEDULE
async function saveReschedule() {
    const client = window.supabaseClient;
    const message = document.getElementById("appointmentMessage");
    const form = document.getElementById("rescheduleForm");

    const appointmentId =
        new URLSearchParams(window.location.search).get("id");

    const dateInput = document.getElementById("newAppointmentDate");
    const timeInput = document.getElementById("newAppointmentTime");

    if (!client || !message || !form || !dateInput || !timeInput) {
        return;
    }

    const date = dateInput.value;
    const time = timeInput.value;

    if (!appointmentId) {
        message.textContent = "Appointment ID is missing.";
        return;
    }

    if (!date || !time) {
        message.textContent = "Please select both a date and a time.";
        return;
    }

    if (!confirm("Save this new appointment date and time?")) {
        return;
    }

    message.textContent = "Saving new appointment schedule...";

   
    try {
        const { data: currentAppointment, error: currentError } = await client
            .from("tbl_appointments")
            .select("appointment_date, queue_number")
            .eq("appointment_id", appointmentId)
            .single();

        if (currentError) throw currentError;

        const newQueueNumber =
            date !== currentAppointment.appointment_date
                ? null
                : currentAppointment.queue_number;

        const { data, error } = await client
            .from("tbl_appointments")
            .update({
                appointment_date: date,
                appointment_time: time,
                queue_number: newQueueNumber
            })
            .eq("appointment_id", appointmentId)
            .in("status", ["pending", "approved"])
            .select("appointment_id, appointment_date, appointment_time");

        if (error) throw error;


        if (error) throw error;

        if (!data || data.length === 0) {
            message.textContent =
                "Schedule not changed. The appointment may no longer be pending.";
            return;
        }

        const appointment = data[0];

        const dateElement = document.getElementById("appointmentDate");
        const timeElement = document.getElementById("appointmentTime");

        if (dateElement) {
            dateElement.textContent =
                new Date(appointment.appointment_date + "T00:00:00")
                    .toLocaleDateString("en-PH", {
                        month: "long",
                        day: "numeric",
                        year: "numeric"
                    });
        }

        if (timeElement) {
            timeElement.textContent = appointment.appointment_time;
        }

        form.hidden = true;
        message.textContent = "Appointment rescheduled successfully!";
    } catch (error) {
        console.error("Reschedule error:", error);
        message.textContent =
            "Could not reschedule appointment: " + error.message;
    }
}


// CANCEL RESCHEDULING
function cancelReschedule() {
    const form = document.getElementById("rescheduleForm");
    const message = document.getElementById("appointmentMessage");

    if (form) form.hidden = true;
    if (message) message.textContent = "";
}

/* ==========================================
   REGISTRAR DASHBOARD DATA
========================================== */

async function loadRegistrarDashboard() {
    const client = window.supabaseClient;
    const tableBody = document.getElementById("transactionsTableBody");

    const setText = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    if (!client) {
        console.error("Supabase client is unavailable.");
        setText("appointmentSystemStatus", "Disconnected");
        setText("queueSystemStatus", "Unavailable");
        return;
    }

    const now = new Date();
    const todayString = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0")
    ].join("-");

    try {
        const { data: appointments, error } = await client
            .from("tbl_appointments")
    .select(`
    appointment_id,
    student_ID,
    service_id,
    appointment_date,
    appointment_time,
    purpose,
    status,
    queue_number,
    queue_type,
  tbl_student (
    student_firstname,
    student_lastname
),
    tbl_services (
        service_name
    )
`)
            .eq("appointment_date", todayString)
            .order("appointment_time", { ascending: true });

        if (error) throw error;

        const records = appointments || [];

        const normalizeStatus = (appointment) =>
            String(appointment.status || "")
                .trim()
                .toLowerCase()
                .replace(/[\s-]+/g, "_");

        setText("todayAppointments", records.length);

        setText(
            "waitingQueue",
            records.filter(a =>
                ["approved", "waiting", "queued", "in_queue"]
                    .includes(normalizeStatus(a))
            ).length
        );

        setText(
            "completedAppointments",
            records.filter(a =>
                ["completed", "complete"].includes(normalizeStatus(a))
            ).length
        );

        setText(
            "pendingRequests",
            records.filter(a =>
                ["pending", "pending_approval"].includes(normalizeStatus(a))
            ).length
        );

        if (tableBody) {
            if (records.length === 0) {
                tableBody.innerHTML =
                    '<tr><td colspan="4">No appointments scheduled for today.</td></tr>';
            } else {
                tableBody.replaceChildren();

                records.forEach(a => {
                    const row = document.createElement("tr");

                    const queueLabel = a.queue_number == null
                        ? "—"
                        : (a.queue_type === "walk_in" ? "W-" : "A-") +
                          String(a.queue_number).padStart(3, "0");

                  const studentName = a.tbl_student
    ? `${a.tbl_student.student_firstname || ""} ${a.tbl_student.student_lastname || ""}`.trim()
    : "Unknown Student";

const serviceName =
    a.tbl_services?.service_name || "Unknown Service";

const values = [
    queueLabel,
    studentName,
    serviceName,
    formatStatus(a.status || "Unknown")
];

                    values.forEach(value => {
                        const cell = document.createElement("td");
                        cell.textContent = value;
                        row.appendChild(cell);
                    });

                    tableBody.appendChild(row);
                });
            }
        }

        setText("appointmentSystemStatus", "Connected");
        setText("queueSystemStatus", "Appointment data loaded");

    } catch (error) {
        console.error("Dashboard loading failed:", error);

        setText("appointmentSystemStatus", "Error loading data");
        setText("queueSystemStatus", "Unavailable");

        if (tableBody) {
            tableBody.innerHTML =
                '<tr><td colspan="4">Unable to load appointments. Check the console.</td></tr>';
        }
    }
}

/* ==========================================
   APPOINTMENTS PAGE - LOAD REAL DATA
========================================== */

async function loadAppointmentsPage() {
    const client = window.supabaseClient;
    const tableBody = document.getElementById("appointmentsTableBody");

    if (!tableBody) return;

    if (!client) {
        tableBody.innerHTML =
            '<tr><td colspan="7">Supabase connection unavailable.</td></tr>';
        return;
    }

    tableBody.innerHTML =
        '<tr><td colspan="7">Loading appointments...</td></tr>';

    try {
        // Load appointments
        const { data: appointments, error } = await client
            .from("tbl_appointments")
           .select("*")
            .order("appointment_date", { ascending: false })
            .order("appointment_time", { ascending: true });

        if (error) throw error;

        if (!appointments || appointments.length === 0) {
            tableBody.innerHTML =
                '<tr><td colspan="7">No appointments found.</td></tr>';
            return;
        }

        // Load student records
        const studentIds = [
            ...new Set(
                appointments
                    .map(a => a.student_ID)
                    .filter(id => id !== undefined && id !== null)
            )
        ];

        const { data: students, error: studentError } = await client
            .from("tbl_student")
          .select(
    "student_ID, student_number, student_firstname, student_lastname, student_email"
)
            .in("student_ID", studentIds);

        if (studentError) throw studentError;

        const studentMap = new Map(
            (students || []).map(student => [
                String(student.student_ID),
                student
            ])
        );

       // Collect service IDs from appointments
const serviceIds = [
    ...new Set(
        appointments
            .map(appointment => appointment.service_id)
            .filter(id => id !== null && id !== undefined)
    )
];

// Load service names
const { data: services, error: serviceError } = await client
    .from("tbl_services")
    .select("service_id, service_name")
    .in("service_id", serviceIds);

if (serviceError) throw serviceError;

const serviceMap = new Map(
    (services || []).map(service => [
        String(service.service_id),
        service.service_name
    ])
);

console.log("Appointments loaded:", appointments.length);
console.log("Service IDs:", serviceIds);
console.log("Service map:", [...serviceMap.entries()]);

        console.log("Service IDs:", serviceIds);
        console.log("Service map:", [...serviceMap.entries()]);

        // Build appointment table
        tableBody.replaceChildren();

        appointments.forEach(appointment => {
            const student = studentMap.get(
                String(appointment.student_ID)
            );

            const studentName = student
                ? `${student.student_firstname || ""} ${student.student_lastname || ""}`.trim()
                : "Student record unavailable";

       const studentNumber = student?.student_number ?? "—";

            const serviceId = appointment.service_id;

            const serviceName = serviceId != null
                ? serviceMap.get(String(serviceId)) || "Service unavailable"
                : "—";

            const date = appointment.appointment_date
                ? new Date(
                    appointment.appointment_date + "T00:00:00"
                ).toLocaleDateString("en-PH", {
                    month: "short",
                    day: "numeric",
                    year: "numeric"
                })
                : "—";

            const time = appointment.appointment_time || "—";
            const status = appointment.status || "Unknown";

            const row = document.createElement("tr");

            [
                studentName,
                studentNumber,
                serviceName,
                date,
                time,
                status
            ].forEach((value, index) => {
                const cell = document.createElement("td");

                if (index === 5) {
                    const badge = document.createElement("span");
                    badge.className =
                        "status " + String(status).toLowerCase();
                    badge.textContent = status;
                    cell.appendChild(badge);
                } else {
                    cell.textContent = String(value);
                }

                row.appendChild(cell);
            });

            const actionCell = document.createElement("td");
            const viewLink = document.createElement("a");

            viewLink.href =
    "appointment-details.html?id=" +
    encodeURIComponent(appointment.appointment_id);

            viewLink.className = "btn btn-green";
            viewLink.textContent = "View";

            actionCell.appendChild(viewLink);
            row.appendChild(actionCell);
            tableBody.appendChild(row);
        });

    } catch (error) {
        console.error("Failed to load appointments:", error);

        tableBody.innerHTML =
            '<tr><td colspan="7">Unable to load appointments. Check the browser console.</td></tr>';
    }
}


if (document.getElementById("appointmentsTableBody")) {
    loadAppointmentsPage().then(() => {

        const searchInput = document.getElementById("searchStudent");
        const statusFilter = document.getElementById("statusFilter");
        const serviceFilter = document.getElementById("serviceFilter");
        const tableBody = document.getElementById("appointmentsTableBody");

        if (!searchInput || !statusFilter || !serviceFilter || !tableBody) {
            return;
        }

        // Populate service dropdown from loaded appointments
        const serviceNames = [
            ...new Set(
                Array.from(tableBody.querySelectorAll("tr"))
                    .map(row => row.cells[2]?.textContent.trim())
                    .filter(name => name && name !== "Service unavailable")
        )];

        serviceFilter.innerHTML = '<option value="">All Services</option>';

        serviceNames.sort().forEach(name => {
            const option = document.createElement("option");
            option.value = name;
            option.textContent = name;
            serviceFilter.appendChild(option);
        });

        // Apply all filters together
        function applyAppointmentFilters() {
            const search = searchInput.value.toLowerCase().trim();
            const selectedStatus = statusFilter.value.toLowerCase();
            const selectedService = serviceFilter.value;

            Array.from(tableBody.querySelectorAll("tr")).forEach(row => {
                if (row.cells.length < 7) return;

                const student = row.cells[0].textContent.toLowerCase();
                const studentNumber = row.cells[1].textContent.toLowerCase();
                const service = row.cells[2].textContent.trim();
                const status = row.cells[5].textContent.toLowerCase().trim();

                const matchesSearch =
                    student.includes(search) ||
                    studentNumber.includes(search);

                const matchesStatus =
                    !selectedStatus || status === selectedStatus;

                const matchesService =
                    !selectedService || service === selectedService;

                row.style.display =
                    matchesSearch && matchesStatus && matchesService
                        ? ""
                        : "none";
            });
        }

        searchInput.addEventListener("input", applyAppointmentFilters);
        statusFilter.addEventListener("change", applyAppointmentFilters);
        serviceFilter.addEventListener("change", applyAppointmentFilters);

    });
}

/* ==========================================
   APPOINTMENT DETAILS PAGE
========================================== */

async function loadAppointmentDetails() {
    const params = new URLSearchParams(window.location.search);
    const appointmentId = params.get("id");

    const setText = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    if (!document.getElementById("studentName")) return;

    const client = window.supabaseClient;

    if (!client) {
        setText("studentName", "Supabase connection unavailable.");
        return;
    }

    if (!appointmentId) {
        setText("studentName", "No appointment ID provided.");
        return;
    }

    setText("studentName", "Loading...");

    try {
        // Load appointment
        const { data: appointment, error: appointmentError } =
            await client
                .from("tbl_appointments")
                .select("*")
                .eq("appointment_id", appointmentId)
                .maybeSingle();

        if (appointmentError) throw appointmentError;

        if (!appointment) {
            setText(
                "studentName",
                "Appointment not found or access denied."
            );
            return;
        }

        
        // Load student
        const { data: student, error: studentError } = await client
            .from("tbl_student")
            .select(
                "student_ID, student_number, student_firstname, student_lastname, student_email"
            )
            .eq("student_ID", appointment.student_ID)
            .maybeSingle();

        if (studentError) throw studentError;


        // Resolve service ID from the appointment
        const serviceId =
            appointment.service_id ??
            appointment.service_ID ??
            appointment.service_id ??
            null;

        let serviceName = "Service unavailable";

        // Look up the actual service name
        if (serviceId !== null) {
            const { data: service, error: serviceError } =
                await client
                    .from("tbl_services")
                    .select("service_id, service_name")
                    .eq("service_id", serviceId)
                    .maybeSingle();

            if (serviceError) throw serviceError;

            if (service) {
                serviceName = service.service_name;
            }
        }

        // Display student information
        setText(
            "studentName",
            student
                ? `${student.student_firstname || ""} ${student.student_lastname || ""}`.trim()
                : "Student record unavailable"
        );

       setText("studentNumber", student?.student_number ?? "—");
        setText("studentEmail", student?.student_email ?? "—");
        setText("serviceName", serviceName);

        // Display appointment information
        setText(
            "appointmentDate",
            appointment.appointment_date
                ? new Date(
                    appointment.appointment_date + "T00:00:00"
                ).toLocaleDateString("en-PH", {
                    month: "long",
                    day: "numeric",
                    year: "numeric"
                })
                : "—"
        );

        setText(
            "appointmentTime",
            appointment.appointment_time ?? "—"
        );

setText("appointmentStatus", appointment.status ?? "Unknown");

setText(
    "queueNumber",
    appointment.queue_number != null
        ? "A-" + String(appointment.queue_number).padStart(3, "0")
        : "Not yet generated"
);


        console.log("Appointment details loaded:", {
            appointmentId,
            serviceId,
            serviceName
        });

    } catch (error) {
        console.error("Failed to load appointment details:", error);

        setText("studentName", "Unable to load appointment details.");
        setText(
            "appointmentMessage",
            error.message || "Check the browser console."
        );
    }
}

if (document.getElementById("studentName")) {
    loadAppointmentDetails();
}


 // ==========================================
 // QUEUE MANAGEMENT - LOAD WAITING QUEUE
 // ==========================================

function getSelectedQueueDate() {
    const dateInput = document.getElementById("queueDate");

    if (dateInput && dateInput.value) {
        return dateInput.value;
    }

    return new Date().toLocaleDateString("en-CA");
}

function getQueueLabel(appointment) {
    const prefix = appointment.queue_type === "walk_in" ? "W-" : "A-";

    if (appointment.queue_number == null) {
        return "Not assigned";
    }

    return prefix + String(appointment.queue_number).padStart(3, "0");
}

async function loadQueuePage() {
    const tableBody = document.getElementById("waitingQueueBody");
    const message = document.getElementById("queueLoadMessage");
    const servingNumber = document.getElementById("nowServingNumber");
    const servingService = document.getElementById("nowServingService");

    if (!tableBody) return;

    const selectedDate = getSelectedQueueDate();

    if (message) message.textContent = "Loading queue...";
    tableBody.innerHTML = "";

    try {
        const { data: appointments, error } = await client
            .from("tbl_appointments")
            .select(`
                appointment_id,
                student_ID,
                service_id,
                appointment_date,
                appointment_time,
                queue_number,
                queue_type,
                status
            `)
            .eq("appointment_date", selectedDate)
            .in("status", ["approved", "in_progress", "serving"])
            .order("queue_number", { ascending: true });

        if (error) throw error;

        const rows = appointments || [];

        const studentIds = [...new Set(
            rows.map(item => item.student_ID).filter(Boolean)
        )];

        const serviceIds = [...new Set(
            rows.map(item => item.service_id).filter(Boolean)
        )];

        let students = [];
        let services = [];

        if (studentIds.length > 0) {
            const result = await client
                .from("tbl_student")
                .select("student_ID, student_firstname, student_lastname")
                .in("student_ID", studentIds);

            if (result.error) throw result.error;
            students = result.data || [];
        }

        if (serviceIds.length > 0) {
            const result = await client
                .from("tbl_services")
                .select("service_id, service_name")
                .in("service_id", serviceIds);

            if (result.error) throw result.error;
            services = result.data || [];
        }

        const studentMap = new Map(
            students.map(student => [
                String(student.student_ID),
                `${student.student_firstname || ""} ${student.student_lastname || ""}`.trim()
            ])
        );

        const serviceMap = new Map(
            services.map(service => [
                String(service.service_id),
                service.service_name
            ])
        );

        const current = rows.find(item =>
            ["in_progress", "serving"].includes(item.status)
        );

        if (servingNumber) {
            servingNumber.textContent = current
                ? getQueueLabel(current)
                : "—";
        }

        if (servingService) {
            servingService.textContent = current
                ? serviceMap.get(String(current.service_id)) || "Service unavailable"
                : "No customer currently being served";
        }

        if (rows.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5">No queue entries for this date.</td>
                </tr>
            `;

            if (message) message.textContent = "Queue loaded.";
            return;
        }

        tableBody.innerHTML = rows.map(item => {
            const studentName =
                studentMap.get(String(item.student_ID)) || "Walk-in / Student";

            const serviceName =
                serviceMap.get(String(item.service_id)) || "Unknown service";

            return `
                <tr>
                    <td>${escapeQueueText(getQueueLabel(item))}</td>
                    <td>${escapeQueueText(studentName)}</td>
                    <td>${escapeQueueText(serviceName)}</td>
                    <td>${escapeQueueText(item.appointment_time || "—")}</td>
                    <td>${escapeQueueText(item.status)}</td>
                </tr>
            `;
        }).join("");

        if (message) message.textContent = "Queue loaded successfully.";

    } catch (error) {
        console.error("Queue loading error:", error);

        if (message) {
            message.textContent = "Could not load queue: " + error.message;
        }

        tableBody.innerHTML = `
            <tr>
                <td colspan="5">Unable to load queue. Check the error message.</td>
            </tr>
        `;
    }
}


// ==========================================
// QUEUE MANAGEMENT - ACTION BUTTONS
// ==========================================

async function queueAction(action) {
    const message = document.getElementById("queueMessage");

    if (message) message.textContent = "Processing queue action...";

    try {
        const selectedDate = getSelectedQueueDate();

        const { data: rows, error: loadError } = await client
            .from("tbl_appointments")
            .select("appointment_id, queue_number, queue_type, service_id, status")
            .eq("appointment_date", selectedDate)
            .in("status", ["approved", "in_progress", "serving"])
            .order("queue_number", { ascending: true });

        if (loadError) throw loadError;

        const queue = rows || [];

        const current = queue.find(item =>
            ["in_progress", "serving"].includes(item.status)
        );

        let target = null;
        let newStatus = null;

       
if (action === "recall") {
    if (!current) {
        throw new Error("No customer is currently being served.");
    }

    const recallStatus = await client
        .channel("registrar-tv-queue")
        .send({
            type: "broadcast",
            event: "queue_recall",
            payload: {
                queue_number: getQueueLabel(current),
                service_id: current.service_id
            }
        });

    if (recallStatus !== "ok") {
        throw new Error("Unable to send TV recall announcement.");
    }

    if (message) {
        message.textContent =
            "Recall announcement sent to TV: " +
            getQueueLabel(current);
    }

    return;
}

        if (action === "start") {
            if (current) {
                throw new Error(
                    "A customer is already being served. Complete them first."
                );
            }

            target = queue.find(item => item.status === "approved");

            if (!target) {
                throw new Error("There are no approved customers waiting.");
            }

            newStatus = "in_progress";

        } else if (action === "hold") {
            if (!current) {
                throw new Error("There is no current customer to hold.");
            }

            target = current;
            newStatus = "approved";

        } else if (action === "complete") {
            if (!current) {
                throw new Error("There is no current customer to complete.");
            }

            target = current;
            newStatus = "completed";

        } else {
            throw new Error("Unknown queue action.");
        }

       
const { data: updatedRows, error: updateError } = await client
    .from("tbl_appointments")
    .update({ status: newStatus })
    .eq("appointment_id", target.appointment_id)
    .eq("status", target.status)
    .select("appointment_id, status, queue_number");

if (updateError) throw updateError;

if (!updatedRows || updatedRows.length === 0) {
    throw new Error(
        "No record was updated. Check the Supabase UPDATE policy for tbl_appointments."
    );
}


        if (message) {
            message.textContent =
                getQueueLabel(target) + " updated to " + newStatus + ".";
        }

        await loadQueuePage();

    } catch (error) {
        console.error("Queue action error:", error);

        if (message) {
            message.textContent = "Queue action failed: " + error.message;
        }
    }
}


// ==========================================
// QUEUE MANAGEMENT - TEXT SAFETY
// ==========================================

function escapeQueueText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}


// Automatically load the queue when the queue page opens.
if (document.getElementById("waitingQueueBody")) {
    loadQueuePage();
}

// ==========================================
// REGISTRAR SERVICES - LOAD REAL DATA
// ==========================================

async function loadServicesPage() {
    const client = window.supabaseClient;
    const tableBody = document.getElementById("servicesTableBody");
    const message = document.getElementById("servicesMessage");

    if (!tableBody) return;

    if (!client) {
        tableBody.innerHTML =
            '<tr><td colspan="6">Supabase connection unavailable.</td></tr>';
        return;
    }

    tableBody.innerHTML =
        '<tr><td colspan="6">Loading services...</td></tr>';

    try {
        const { data: services, error } = await client
            .from("tbl_services")
            .select("service_id, service_name, service_status, preparation_days, service_category, service_price, service_description")
            .order("service_id", { ascending: true });

        if (error) throw error;

        tableBody.replaceChildren();

        if (!services || services.length === 0) {
            tableBody.innerHTML =
                '<tr><td colspan="6">No services found.</td></tr>';
            return;
        }

const searchTerm = (
    document.getElementById("serviceSearch")?.value || ""
).trim().toLowerCase();

const selectedStatus = (
    document.getElementById("serviceStatusFilter")?.value || "all"
).toLowerCase();

const filteredServices = services.filter(service => {
    const matchesSearch =
        (service.service_name || "").toLowerCase().includes(searchTerm) ||
        (service.service_category || "").toLowerCase().includes(searchTerm);

    const matchesStatus =
        selectedStatus === "all" ||
        selectedStatus === "" ||
        (service.service_status || "").toLowerCase() === selectedStatus;

    return matchesSearch && matchesStatus;
});

      filteredServices.forEach(service => {

            const row = document.createElement("tr");

            const values = [
                service.service_name || "—",
                service.service_category || "—",
                service.service_price != null
                    ? "₱" + Number(service.service_price).toFixed(2)
                    : "Not specified",
                service.preparation_days ?? 0
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = String(value);
                row.appendChild(cell);
            });

            const statusCell = document.createElement("td");
            const badge = document.createElement("span");

            const status = service.service_status || "Inactive";

            badge.className =
                "status " + status.toLowerCase();

            badge.textContent = status;
            statusCell.appendChild(badge);
            row.appendChild(statusCell);

         const actionCell = document.createElement("td");

const editButton = document.createElement("button");
editButton.type = "button";
editButton.textContent = "Edit";
editButton.className = "edit-service-btn";

editButton.addEventListener("click", () => {
    document.getElementById("serviceId").value = service.service_id;
    document.getElementById("serviceName").value = service.service_name || "";
    document.getElementById("serviceCategory").value = service.service_category || "";
    document.getElementById("servicePrice").value = service.service_price ?? "";
    document.getElementById("servicePrepDays").value = service.preparation_days ?? 0;
    document.getElementById("serviceDescription").value = service.service_description || "";
    document.getElementById("serviceStatus").value = service.service_status || "Active";

    document.getElementById("serviceFormTitle").textContent = "Edit Service";
    document.getElementById("serviceFormMessage").textContent = "";

    const editFormPanel = document.getElementById("serviceFormPanel");
    editFormPanel.style.display = "block";
    editFormPanel.scrollIntoView({ behavior: "smooth" });
});

actionCell.appendChild(editButton);

// Activate / Deactivate button
const toggleButton = document.createElement("button");
const isActive = (service.service_status || "").toLowerCase() === "active";

toggleButton.type = "button";
toggleButton.textContent = isActive ? "Deactivate" : "Activate";
toggleButton.className = "toggle-service-btn";

toggleButton.addEventListener("click", async () => {
    const newStatus = isActive ? "Inactive" : "Active";

    const confirmChange = confirm(
        `Are you sure you want to ${isActive ? "deactivate" : "activate"} this service?`
    );

    if (!confirmChange) return;

    const { data, error } = await client
    .from("tbl_services")
    .update({ service_status: newStatus })
    .eq("service_id", service.service_id)
    .select("service_id, service_status");

console.log("Status update result:", data);

    if (error) {
    console.error("Service status update error:", error);
    alert("Failed to update service status: " + error.message);
    return;
}

if (!data || data.length === 0) {
    console.error("No service record was updated.");
    alert("No service was updated. Please check your permissions.");
    return;
}

alert(`Service ${newStatus.toLowerCase()} successfully!`);
await loadServicesPage();
    alert(`Service ${newStatus.toLowerCase()} successfully!`);
    await loadServicesPage();
});

actionCell.appendChild(toggleButton);
row.appendChild(actionCell);

            tableBody.appendChild(row);
        });

        if (message) {
            message.textContent =
              filteredServices.length + " services found.";
        }

        console.log("Services loaded:", services.length);

    } catch (error) {
        console.error("Failed to load services:", error);

        tableBody.innerHTML =
            '<tr><td colspan="6">Unable to load services. Check the browser console.</td></tr>';

        if (message) {
            message.textContent = error.message;
        }
    }
}

if (document.getElementById("servicesTableBody")) {
    loadServicesPage();

const serviceSearch = document.getElementById("serviceSearch");
const serviceStatusFilter = document.getElementById("serviceStatusFilter");

if (serviceSearch) {
    serviceSearch.addEventListener("input", loadServicesPage);
}

if (serviceStatusFilter) {
    serviceStatusFilter.addEventListener("change", loadServicesPage);
}

    const addButton = document.getElementById("addServiceBtn");
    const formPanel = document.getElementById("serviceFormPanel");
    const formTitle = document.getElementById("serviceFormTitle");
    const serviceForm = document.getElementById("serviceForm");

    if (addButton) {
        addButton.addEventListener("click", () => {
            serviceForm.reset();

            document.getElementById("serviceId").value = "";
            document.getElementById("servicePrepDays").value = 0;
            document.getElementById("serviceStatus").value = "Active";

            formTitle.textContent = "Add New Service";
            formPanel.style.display = "block";
            formPanel.scrollIntoView({ behavior: "smooth" });
        });
    }

    const cancelButton = document.getElementById("cancelServiceBtn");

    if (cancelButton) {
        cancelButton.addEventListener("click", () => {
            formPanel.style.display = "none";
            serviceForm.reset();
        });
    }

    // Save a new service to Supabase
    if (serviceForm) {
        serviceForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const client = window.supabaseClient;
            const formMessage = document.getElementById("serviceFormMessage");

            const serviceName = document.getElementById("serviceName").value.trim();
            const category = document.getElementById("serviceCategory").value.trim();
            const priceValue = document.getElementById("servicePrice").value;
            const prepDays = Number(document.getElementById("servicePrepDays").value);
            const description = document.getElementById("serviceDescription").value.trim();
            const status = document.getElementById("serviceStatus").value;

            if (!serviceName) {
                formMessage.textContent = "Please enter a service name.";
                return;
            }

            if (!Number.isInteger(prepDays) || prepDays < 0) {
                formMessage.textContent = "Preparation days must be a non-negative whole number.";
                return;
            }

            const serviceData = {
                service_name: serviceName,
                service_category: category || null,
                service_price: priceValue === "" ? null : Number(priceValue),
                preparation_days: prepDays,
                service_description: description || null,
                service_status: status
            };

        try {
    const serviceId = document.getElementById("serviceId").value;

    formMessage.textContent = serviceId
        ? "Updating service..."
        : "Saving service...";

    let result;

   if (serviceId) {
    result = await client
        .from("tbl_services")
        .update(serviceData)
        .eq("service_id", serviceId)
        .select();
} else {
    result = await client
        .from("tbl_services")
        .insert(serviceData)
        .select();
}

if (result.error) throw result.error;

console.log("SAVE HANDLER REACHED");
console.log("Service save result:", result.data);

    formMessage.textContent = serviceId
        ? "Service updated successfully!"
        : "Service added successfully!";

    serviceForm.reset();
    document.getElementById("serviceId").value = "";
    formPanel.style.display = "none";

    await loadServicesPage();

    const servicesMessage = document.getElementById("servicesMessage");

    if (servicesMessage) {
        servicesMessage.textContent = serviceId
            ? "Service updated successfully."
            : "New service added successfully.";
    }

} catch (error) {
    console.error("Save service error:", error);
    formMessage.textContent = "Unable to save service: " + error.message;
}
        });
    }

}

function formatStatus(status) {
    const labels = {
        pending: "Pending",
        approved: "Approved",
        in_progress: "In Progress",
        completed: "Completed",
        cancelled: "Cancelled"
    };

    return labels[status] || status;
}


async function loadReports(startDate = "", endDate = "") {
    const client = window.supabaseClient;

    const tableBody = document.getElementById("reportTableBody");
    const message = document.getElementById("reportMessage");

    if (!tableBody) return;

    tableBody.innerHTML = `
        <tr><td colspan="5">Loading transactions...</td></tr>
    `;

    try {
        let query = client
            .from("tbl_appointments")
            .select(`
                appointment_id,
                appointment_date,
                queue_number,
                queue_type,
                status,
                tbl_student (
                    student_firstname
                ),
                tbl_services (
                    service_name
                )
            `)
            .order("appointment_date", { ascending: false });

        if (startDate) {
            query = query.gte("appointment_date", startDate);
        }

        if (endDate) {
            query = query.lte("appointment_date", endDate);
        }

        const { data, error } = await query;

        if (error) throw error;

        const appointments = data || [];

        const counts = {
            total: appointments.length,
            completed: 0,
            in_progress: 0,
            pending: 0,
            approved: 0,
            cancelled: 0
        };

        appointments.forEach(appointment => {
            const status = appointment.status;

            if (counts[status] !== undefined) {
                counts[status]++;
            }
        });

        document.getElementById("totalTransactions").textContent = counts.total;
        document.getElementById("completedTransactions").textContent = counts.completed;
        document.getElementById("inProgressTransactions").textContent = counts.in_progress;
        document.getElementById("pendingTransactions").textContent = counts.pending;
        document.getElementById("approvedTransactions").textContent = counts.approved;
        document.getElementById("cancelledTransactions").textContent = counts.cancelled;

        if (appointments.length === 0) {
            tableBody.innerHTML = `
                <tr><td colspan="5">No transactions found.</td></tr>
            `;
            if (message) message.textContent = "No transactions found for the selected date range.";
            return;
        }

        tableBody.innerHTML = appointments.map(appointment => {
            const student = appointment.tbl_student;
            const service = appointment.tbl_services;

            const studentName = student
                ? student.student_firstname || "Unknown Student"
                : "Unknown Student";

            const serviceName = service
                ? service.service_name || "Unknown Service"
                : "Unknown Service";

            const queuePrefix = appointment.queue_type === "walk_in" ? "W" : "A";
            const queueNumber = appointment.queue_number
                ? `${queuePrefix}-${String(appointment.queue_number).padStart(3, "0")}`
                : "Not generated";

            const formattedDate = appointment.appointment_date
                ? new Date(appointment.appointment_date + "T00:00:00").toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric"
                })
                : "—";

            const status = appointment.status || "unknown";

            return `
                <tr>
                    <td>${formattedDate}</td>
                    <td>${queueNumber}</td>
                    <td>${studentName}</td>
                    <td>${serviceName}</td>
                    <td>
                        <span class="status ${status}">
                            ${formatStatus(status)}
                        </span>
                    </td>
                </tr>
            `;
        }).join("");

        if (message) {
            message.textContent = `${appointments.length} transaction(s) found.`;
        }

    } catch (error) {
        console.error("Reports loading error:", error);

        tableBody.innerHTML = `
            <tr><td colspan="5">Unable to load transactions.</td></tr>
        `;

        if (message) {
            message.textContent = "Error loading report: " + error.message;
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const generateButton = document.getElementById("generateReportBtn");
    const printButton = document.getElementById("printReportBtn");

    const startDate = document.getElementById("reportStartDate");
    const endDate = document.getElementById("reportEndDate");

    if (!generateButton) return;

    loadReports();

    generateButton.addEventListener("click", () => {
        if (startDate.value && endDate.value && startDate.value > endDate.value) {
            alert("Start date cannot be later than end date.");
            return;
        }

        loadReports(startDate.value, endDate.value);
    });

    if (printButton) {
        printButton.addEventListener("click", () => {
            window.print();
        });
    }
});