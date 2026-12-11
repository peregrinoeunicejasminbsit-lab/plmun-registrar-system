// ========================================
// LOGIN
// ========================================


const loginForm = document.getElementById("loginForm");

if (loginForm) {
  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    const studentNumber = document
      .getElementById("loginStudentNumber")
      .value.trim();
    const role = document.getElementById("loginRole").value;

    if (!email || !password || !studentNumber || role !== "student") {
      alert("Please complete all fields and select Student as your role.");
      return;
    }

    try {
      const { data, error } = await window.supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
      });

      if (error) {
        alert("Login failed: " + error.message);
        return;
      }

     const { data: student, error: studentError } = await window.supabaseClient
    .from("tbl_student")
    .select("student_ID, student_number, student_firstname, student_lastname")
    .eq("student_number", Number(studentNumber))
    .eq("auth_user_id", data.user.id)
    .single();

      if (studentError || !student) {
        await window.supabaseClient.auth.signOut();
        alert("Your student number is not linked to this account.");
        return;
      }

      localStorage.setItem("studentID", String(student.student_ID));
      localStorage.setItem("studentNumber", String(student.student_number));
      localStorage.setItem("studentEmail", email);
      localStorage.setItem(
        "studentName",
        student.student_firstname + " " + student.student_lastname
      );

      window.location.href = "student-dashboard.html";
   
    } catch (error) {
      console.error("Login error:", error);
      alert("Login error: " + (error.message || JSON.stringify(error)));
    }
  });
}


// ========================================
// REGISTER
// ========================================

const registerForm = document.getElementById("registerForm");

if (registerForm) {
  registerForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document
      .getElementById("registerEmail")
      .value.trim()
      .toLowerCase();

    const password = document
      .getElementById("registerPassword")
      .value;

    const studentNumber = document
      .getElementById("registerStudentNumber")
      .value.trim();

    const submitButton = registerForm.querySelector(
      'button[type="submit"]'
    );

    if (!email || !password || !studentNumber) {
      alert("Please complete all required fields.");
      return;
    }

    if (password.length < 8) {
      alert("Password must be at least 8 characters.");
      return;
    }

    try {
      if (submitButton) submitButton.disabled = true;

      const { data, error } =
        await window.supabaseClient.functions.invoke(
          "register-student",
          {
            body: {
              studentNumber: studentNumber,
              email: email,
              password: password
            }
          }
        );

      if (error) {
        console.error("Registration error:", error);
        alert("Registration failed. Please try again.");
        return;
      }

      if (!data || !data.success) {
        alert(data?.error || "Registration failed.");
        return;
      }

      alert(data.message || "Registration successful!");

      window.location.href = "index.html";

    } catch (error) {
      console.error("Unexpected registration error:", error);
      alert("Something went wrong during registration.");

    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}


/* ========================================
   STUDENT NAME
======================================== */

const savedStudentName =
    localStorage.getItem("studentName") || "Student";

const studentNameElement =
    document.getElementById("studentName");

const dashboardStudentNameElement =
    document.getElementById("dashboardStudentName");

if (studentNameElement) {
    studentNameElement.textContent = savedStudentName;
}

if (dashboardStudentNameElement) {
    dashboardStudentNameElement.textContent = savedStudentName;
}



const logoutButton = document.getElementById("logoutButton");

if (logoutButton) {
  logoutButton.addEventListener("click", async function () {
    const confirmLogout = confirm("Are you sure you want to log out?");

    if (!confirmLogout) return;

    try {
      const { error } = await window.supabaseClient.auth.signOut();

      if (error) {
        console.error("Logout error:", error);
        alert("Could not log out: " + error.message);
        return;
      }

      localStorage.removeItem("studentNumber");
      localStorage.removeItem("studentEmail");
      localStorage.removeItem("studentName");

      window.location.href = "index.html";
    } catch (error) {
      console.error("Unexpected logout error:", error);
      alert("Something went wrong while logging out.");
    }
  });
}



// ========================================
// DASHBOARD BUTTONS
// ========================================

const appointmentButton =
    document.getElementById(
        "appointmentButton"
    );


if (appointmentButton) {

    appointmentButton.addEventListener(
        "click",
        function() {

            window.location.href =
                "make-appointment.html";

        }
    );

}


const appointmentsButton =
    document.getElementById(
        "appointmentsButton"
    );


if (appointmentsButton) {

    appointmentsButton.addEventListener(
        "click",
        function() {

            window.location.href =
                "my-appointments.html";

        }
    );

}


const queueButton =
    document.getElementById(
        "queueButton"
    );


if (queueButton) {

    queueButton.addEventListener(
        "click",
        function() {

            window.location.href =
                "queue-status.html";

        }
    );

}


const walkInButton =
    document.getElementById(
        "walkInButton"
    );


if (walkInButton) {

    walkInButton.addEventListener(
        "click",
        function() {

            window.location.href =
                "walk-in.html";

        }
    );

}

// ========================================
// MAKE APPOINTMENT
// ========================================

const appointmentForm =
    document.getElementById("appointmentForm");

/* ========================================
   APPOINTMENT DATE RESTRICTIONS
======================================== */

// Add official non-working dates and PLMun
// office closure dates here, using YYYY-MM-DD.
const officeHolidays = [
    // Example: "2026-12-25",
    // Add confirmed closure dates here.
];

function getAppointmentDateRestriction(dateString) {
    // Parse the date as a local calendar date.
    const parts = dateString.split("-").map(Number);
    const date = new Date(parts[0], parts[1] - 1, parts[2]);

    if (
        date.getFullYear() !== parts[0] ||
        date.getMonth() !== parts[1] - 1 ||
        date.getDate() !== parts[2]
    ) {
        return "Please select a valid appointment date.";
    }

    const dayOfWeek = date.getDay();

    if (dayOfWeek === 0 || dayOfWeek === 6) {
        return "Appointments are not available on Saturdays or Sundays. Please choose a weekday.";
    }

    if (officeHolidays.includes(dateString)) {
        return "The Registrar's Office is closed on this date. Please choose another date.";
    }

    return null;
}


// ========================================
// APPOINTMENT SESSION AVAILABILITY
// ========================================

async function updateSessionAvailability() {
    const dateInput = document.getElementById("appointmentDate");
    const timeSelect = document.getElementById("appointmentTime");
    const availabilityText = document.getElementById("sessionAvailability");

    if (!dateInput || !timeSelect || !availabilityText) return;

    const selectedDate = dateInput.value;

    if (!selectedDate) {
        availabilityText.textContent =
            "Select an appointment date to check available slots.";
        return;
    }

    const restriction = getAppointmentDateRestriction(selectedDate);

    if (restriction) {
        availabilityText.textContent = restriction;
        return;
    }

    availabilityText.textContent = "Checking availability...";

    try {
        const { data, error } = await window.supabaseClient.rpc(
            "get_appointment_session_counts",
            { p_date: selectedDate }
        );

        if (error) throw error;

        const counts = Array.isArray(data) ? data[0] : data;

        if (!counts) {
            throw new Error("No availability information returned.");
        }

        const morningRemaining = Math.max(
            0, 15 - Number(counts.morning_count)
        );

        const afternoonRemaining = Math.max(
            0, 15 - Number(counts.afternoon_count)
        );

        availabilityText.textContent =
            `Morning: ${morningRemaining}/15 slots available | ` +
            `Afternoon: ${afternoonRemaining}/15 slots available`;

        Array.from(timeSelect.options).forEach(option => {
            if (!option.value) return;

            const label = option.textContent.trim();
            const match = label.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);

            if (!match) return;

            let hour = Number(match[1]);
            const period = match[3].toUpperCase();

            if (period === "PM" && hour !== 12) hour += 12;
            if (period === "AM" && hour === 12) hour = 0;

            const isMorning = hour < 12;

            const isFull = isMorning
                ? morningRemaining === 0
                : afternoonRemaining === 0;

            option.disabled = isFull;

            option.textContent = isFull
                ? label.replace(" (Session Full)", "") + " (Session Full)"
                : label.replace(" (Session Full)", "");
        });

        if (timeSelect.selectedOptions[0]?.disabled) {
            timeSelect.value = "";
        }

    } catch (error) {
        console.error("Availability check error:", error);

        availabilityText.textContent =
            "Unable to check availability. Please try again later.";
    }
}

// Listen for date changes.
const availabilityDateInput =
    document.getElementById("appointmentDate");

if (availabilityDateInput) {
    availabilityDateInput.addEventListener(
        "change",
        updateSessionAvailability
    );

    if (availabilityDateInput.value) {
        updateSessionAvailability();
    }
}


if (appointmentForm) {

    // Prevent same-day appointment
    const appointmentDate =
        document.getElementById("appointmentDate");

    if (appointmentDate) {

        const tomorrow = new Date();

        tomorrow.setDate(
            tomorrow.getDate() + 1
        );

        const year =
            tomorrow.getFullYear();

        const month =
            String(
                tomorrow.getMonth() + 1
            ).padStart(2, "0");

        const day =
            String(
                tomorrow.getDate()
            ).padStart(2, "0");

        appointmentDate.min =
            `${year}-${month}-${day}`;
    }


    appointmentForm.addEventListener(
        "submit",
        async function(event) {

            event.preventDefault();

            const serviceId =
                document.getElementById(
                    "appointmentService"
                ).value;

            const date =
                document.getElementById(
                    "appointmentDate"
                ).value;

            const timeText =
                document.getElementById(
                    "appointmentTime"
                ).value;

            const purpose =
                document.getElementById(
                    "appointmentPurpose"
                ).value.trim();

            const studentNumber =
                localStorage.getItem(
                    "studentNumber"
                );

console.log("Student Number:", studentNumber);
console.log("Service ID:", serviceId);
console.log("Date:", date);
console.log("Time:", timeText);
console.log("Purpose:", purpose);


            // Check required fields
            if (
                !serviceId ||
                !date ||
                !timeText ||
                !purpose ||
                !studentNumber
            ) {
                alert("Please complete all required fields.");
                return;
            }

            // Check appointment date restrictions
            const dateRestriction = getAppointmentDateRestriction(date);

            console.log("Selected date:", date);
            console.log("Date restriction:", dateRestriction);

            if (dateRestriction) {
                alert(dateRestriction);
                return;
            }

            try {


              
                // ========================================
                // FIND AND VERIFY STUDENT
                // ========================================

                const {
                    data: { user },
                    error: authError
                } = await window.supabaseClient.auth.getUser();

                if (authError || !user) {
                    alert("Your login session has expired. Please log in again.");
                    return;
                }

                const {
                    data: student,
                    error: studentError
                } = await window.supabaseClient
                    .from("tbl_student")
                    .select("student_ID, auth_user_id")
                    .eq("student_number", Number(studentNumber))
                    .eq("auth_user_id", user.id)
                    .single();

                if (studentError || !student) {
                    console.error("Student verification error:", studentError);
                    console.log("Authenticated user ID:", user.id);
                    console.log("Student number:", studentNumber);

                    alert("Your student record is not linked to your current login. Please log in again or contact the administrator.");
                    return;
                }

                console.log("Verified student:", student);


                // ========================================
// VERIFY THAT SELECTED SERVICE IS ACTIVE
// ========================================

const {
    data: selectedService,
    error: serviceCheckError
} = await window.supabaseClient
    .from("tbl_services")
    .select("service_id, service_status")
    .eq("service_id", Number(serviceId))
    .eq("service_status", "Active")
    .maybeSingle();

if (serviceCheckError) {
    console.error("Service validation error:", serviceCheckError);
    alert("Unable to verify the selected service. Please try again.");
    return;
}

if (!selectedService) {
    alert(
        "This service is currently unavailable. " +
        "Please select another active service."
    );
    return;
}

console.log("Verified active service:", selectedService);

                // ========================================
                // CONVERT TIME
                // ========================================

                // Example:
                // "8:00 AM - 8:30 AM"
                // becomes:
                // "08:00:00"

                let startTime =
                    timeText
                        .split(" - ")[0]
                        .trim();

                let [time, period] =
                    startTime.split(" ");

                let [hours, minutes] =
                    time.split(":");

                hours = Number(hours);

                if (period === "PM" && hours !== 12) {
                    hours += 12;
                }

                if (period === "AM" && hours === 12) {
                    hours = 0;
                }

                const appointmentTime =
                    `${String(hours).padStart(2, "0")}:${minutes}:00`;


                // ========================================
                // INSERT APPOINTMENT
                // ========================================

                const {
                    data: appointment,
                    error: appointmentError
                } = await supabaseClient
                    .from("tbl_appointments")
                    .insert([
                        {
                            student_ID:
                                student.student_ID,

                            service_id:
                                Number(serviceId),

                            appointment_date:
                                date,

                            appointment_time:
                                appointmentTime,

                            purpose:
                                purpose,

                            status:
                                "pending"
                        }
                    ])
                    .select()
                    .single();


                if (appointmentError) {

    console.error(
        "Appointment insert error:",
        appointmentError
    );

    if (
        appointmentError.message &&
        appointmentError.message.includes("selected session is full")
    ) {
        alert(
            "Sorry! This session has reached its 15-appointment limit. " +
            "Please select another session or date."
        );
    } else {
        alert(
            "Unable to submit appointment: " +
            appointmentError.message
        );
    }

    return;
}


                // ========================================
                // SAVE FOR DISPLAY
                // ========================================

                localStorage.setItem(
                    "appointmentService",
                    serviceId
                );

                localStorage.setItem(
                    "appointmentDate",
                    date
                );

                localStorage.setItem(
                    "appointmentTime",
                    timeText
                );

                localStorage.setItem(
                    "appointmentPurpose",
                    purpose
                );

                localStorage.setItem(
                    "appointmentStatus",
                    "Pending"
                );

                localStorage.setItem(
                    "appointmentId",
                    appointment.appointment_id
                );


                // ========================================
                // SUCCESS
                // ========================================

                alert(
                    "Appointment request submitted successfully!"
                );

                window.location.href =
                    "my-appointments.html";

            }

            catch (error) {

                console.error(
                    "Unexpected appointment error:",
                    error
                );

                alert(
                    "Something went wrong while submitting your appointment."
                );
            }

        }
    );
}


// ========================================
// DISPLAY APPOINTMENT
// ========================================

const savedAppointmentService =
    localStorage.getItem(
        "appointmentService"
    );


const savedAppointmentDate =
    localStorage.getItem(
        "appointmentDate"
    );


const savedAppointmentTime =
    localStorage.getItem(
        "appointmentTime"
    );


const savedAppointmentStatus =
    localStorage.getItem(
        "appointmentStatus"
    );



const currentService =
    document.getElementById(
        "currentService"
    );


const currentDate =
    document.getElementById(
        "currentDate"
    );


const currentTime =
    document.getElementById(
        "currentTime"
    );


const currentStatus =
    document.getElementById(
        "currentStatus"
    );



if (
    currentService &&
    savedAppointmentService
) {

    currentService.textContent =
        savedAppointmentService;

}


if (
    currentDate &&
    savedAppointmentDate
) {

    currentDate.textContent =
        savedAppointmentDate;

}


if (
    currentTime &&
    savedAppointmentTime
) {

    currentTime.textContent =
        savedAppointmentTime;

}


if (
    currentStatus &&
    savedAppointmentStatus
) {

    currentStatus.textContent =
        savedAppointmentStatus;

}


// ==========================================
// WALK-IN
// ==========================================

const walkInForm = document.getElementById("walkInForm");

if (walkInForm) {

    walkInForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const service = document.getElementById("walkInService").value;
        const purpose = document.getElementById("walkInPurpose").value.trim();

        const message = document.getElementById("walkInMessage");
        const submitButton = document.getElementById("generateQueueButton");

        // Get logged-in student ID
        const studentID = localStorage.getItem("studentID");

        if (!studentID) {
            if (message) {
                message.textContent = "Please log in again before submitting.";
            }
            return;
        }

        if (!service || !purpose) {
            if (message) {
                message.textContent = "Please select a service and enter your purpose.";
            }
            return;
        }

        try {

            if (submitButton) {
                submitButton.disabled = true;
                submitButton.textContent = "Generating queue number...";
            }

            if (message) {
                message.textContent = "Submitting your walk-in request...";
            }

            // Use the local date and current time
            const now = new Date();

            const appointmentDate = [
                now.getFullYear(),
                String(now.getMonth() + 1).padStart(2, "0"),
                String(now.getDate()).padStart(2, "0")
            ].join("-");

            const appointmentTime = [
                String(now.getHours()).padStart(2, "0"),
                String(now.getMinutes()).padStart(2, "0"),
                String(now.getSeconds()).padStart(2, "0")
            ].join(":");

            // Save walk-in request to Supabase
            const { data, error } = await supabaseClient
                .from("tbl_appointments")
                .insert({
                    student_ID: studentID,
                    service_id: Number(service),
                    appointment_date: appointmentDate,
                    appointment_time: appointmentTime,
                    purpose: purpose,
                    status: "approved",
                    queue_type: "walk_in"
                })
                .select("appointment_id, queue_number, queue_type, status")
                .single();

            if (error) throw error;

            if (data.queue_number === null || data.queue_number === undefined) {
                throw new Error(
                    "Your request was saved, but no queue number was generated. Please contact the Registrar."
                );
            }

            // Format the actual number generated by Supabase
            const queueNumber = "W-" +
                String(data.queue_number).padStart(3, "0");

            const selectedServiceName =
                document.getElementById("walkInService")
                    .selectedOptions[0].textContent;

            // Store actual queue information
            localStorage.setItem("queueService", selectedServiceName);
            localStorage.setItem("queueStatus", "Waiting");
            localStorage.setItem("currentQueueNumber", queueNumber);
            localStorage.setItem("peopleAhead", "0");
            localStorage.setItem("queueWindow", "Pending");
            localStorage.setItem("currentAppointmentID", data.appointment_id);

            // Display confirmation
            const generatedQueue = document.getElementById("generatedQueue");
            const generatedQueueNumber = document.getElementById("generatedQueueNumber");
            const confirmationMessage = document.getElementById("queueConfirmationMessage");

            if (generatedQueueNumber) {
                generatedQueueNumber.textContent = queueNumber;
            }

            if (confirmationMessage) {
                confirmationMessage.textContent =
                    "Your walk-in request has been submitted successfully.";
            }

            if (generatedQueue) {
                generatedQueue.style.display = "block";
            }

            walkInForm.style.display = "none";

            if (message) {
                message.textContent = "";
            }

            console.log("Walk-in request saved:", data);

        } catch (error) {

            console.error("Walk-in submission error:", error);

            if (message) {
                message.textContent =
                    error.message || "Unable to submit your walk-in request.";
            }

        } finally {

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Generate Queue Number";
            }

        }

    });

}

     if (document.getElementById("queueNumber")) {
    loadStudentQueueStatus();
}

/* ========================================
   QUEUE STATUS — SUPABASE
======================================== */

async function loadStudentQueueStatus() {
    const queueNumberElement = document.getElementById("queueNumber");
    const queueStatusText = document.getElementById("queueStatusText");
    const queueServiceElement = document.getElementById("queueService");
    const currentQueueNumberElement = document.getElementById("currentQueueNumber");
    const peopleAheadElement = document.getElementById("peopleAhead");
    const queueWindowElement = document.getElementById("queueWindow");

    if (!queueNumberElement) return;

    const client = window.supabaseClient;

    if (!client) {
        queueStatusText.textContent = "Supabase connection unavailable.";
        return;
    }

    queueStatusText.textContent = "Loading queue status...";

    try {
        const studentNumber = localStorage.getItem("studentNumber");

        if (!studentNumber) {
            window.location.href = "index.html";
            return;
        }

        // Identify the logged-in student.
        const { data: student, error: studentError } = await client
            .from("tbl_student")
            .select("student_ID")
            .eq("student_number", Number(studentNumber))
            .single();

        if (studentError || !student) {
            throw new Error("Unable to find your student record.");
        }

        // Get today's local date.
        const now = new Date();

        const today = [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, "0"),
            String(now.getDate()).padStart(2, "0")
        ].join("-");

        // Retrieve today's and upcoming queue records.
        const { data: appointments, error: appointmentError } = await client
            .from("tbl_appointments")
            .select(`
                appointment_id,
                appointment_date,
                appointment_time,
                status,
                queue_number,
                queue_type,
                service_id
            `)
            .eq("student_ID", student.student_ID)
            .gte("appointment_date", today)
            .not("queue_number", "is", null)
            .in("status", [
                "approved",
                "in_progress",
                "serving",
                "completed"
            ])
            .order("appointment_date", { ascending: true })
            .order("appointment_id", { ascending: false });

        if (appointmentError) throw appointmentError;

        if (!appointments || appointments.length === 0) {
            queueNumberElement.textContent = "--";
            queueStatusText.textContent = "No active or upcoming appointment.";

            if (queueServiceElement) queueServiceElement.textContent = "--";
            if (currentQueueNumberElement) currentQueueNumberElement.textContent = "--";
            if (peopleAheadElement) peopleAheadElement.textContent = "--";
            if (queueWindowElement) queueWindowElement.textContent = "--";

            return;
        }

        // Prioritize today's active queue.
        const todayAppointments = appointments.filter(
            item => item.appointment_date === today
        );

        const activeToday = todayAppointments.filter(item =>
            ["approved", "in_progress", "serving"].includes(
                (item.status || "").toLowerCase()
            )
        );

        // Otherwise, select the next upcoming approved appointment.
        const upcomingAppointments = appointments.filter(item =>
            item.appointment_date > today &&
            (item.status || "").toLowerCase() === "approved"
        );

        const completedToday = todayAppointments.filter(item =>
            (item.status || "").toLowerCase() === "completed"
        );

        const appointment =
            activeToday.find(item =>
                ["in_progress", "serving"].includes(
                    (item.status || "").toLowerCase()
                )
            ) ||
            activeToday[0] ||
            upcomingAppointments[0] ||
            completedToday[0];

        if (!appointment) {
            queueNumberElement.textContent = "--";
            queueStatusText.textContent = "No active or upcoming appointment.";

            if (queueServiceElement) queueServiceElement.textContent = "--";
            if (currentQueueNumberElement) currentQueueNumberElement.textContent = "--";
            if (peopleAheadElement) peopleAheadElement.textContent = "--";
            if (queueWindowElement) queueWindowElement.textContent = "--";

            return;
        }

        // Format the student's queue number.
        const prefix =
            appointment.queue_type === "walk_in" ? "W-" : "A-";

        const myQueueNumber =
            prefix + String(appointment.queue_number).padStart(3, "0");

        queueNumberElement.textContent = myQueueNumber;

        const status = (appointment.status || "").toLowerCase();
        const isUpcoming = appointment.appointment_date > today;

        if (isUpcoming) {
            queueStatusText.textContent =
                "Upcoming appointment — " + appointment.appointment_date;
        } else {
            const statusLabels = {
                approved: "Waiting",
                in_progress: "Now being served",
                serving: "Now being served",
                completed: "Completed"
            };

            queueStatusText.textContent =
                statusLabels[status] || status;
        }

        // Retrieve the service name.
        const { data: service, error: serviceError } = await client
            .from("tbl_services")
            .select("service_name")
            .eq("service_id", appointment.service_id)
            .maybeSingle();

        if (serviceError) throw serviceError;

        if (queueServiceElement) {
            queueServiceElement.textContent =
                service?.service_name || "--";
        }

        // Upcoming appointments are not part of today's active queue.
        if (isUpcoming || status === "completed") {
            if (currentQueueNumberElement) {
                currentQueueNumberElement.textContent = "--";
            }

            if (peopleAheadElement) {
                peopleAheadElement.textContent = "--";
            }

            if (queueWindowElement) {
                queueWindowElement.textContent = "--";
            }

            return;
        }

        // Retrieve the current serving queue item.
        const { data: servingItems, error: servingError } = await client
            .from("tbl_appointments")
            .select("queue_number, queue_type")
            .eq("appointment_date", today)
            .in("status", ["in_progress", "serving"])
            .not("queue_number", "is", null)
            .order("appointment_id", { ascending: true })
            .limit(1);

        if (servingError) throw servingError;

        if (currentQueueNumberElement) {
            if (servingItems && servingItems.length > 0) {
                const current = servingItems[0];

                const currentPrefix =
                    current.queue_type === "walk_in" ? "W-" : "A-";

                currentQueueNumberElement.textContent =
                    currentPrefix +
                    String(current.queue_number).padStart(3, "0");
            } else {
                currentQueueNumberElement.textContent = "--";
            }
        }

        // Count people ahead in the same queue type.
        const { data: waitingItems, error: waitingError } = await client
            .from("tbl_appointments")
            .select("queue_number")
            .eq("appointment_date", today)
            .eq("queue_type", appointment.queue_type || "appointment")
            .eq("status", "approved")
            .lt("queue_number", appointment.queue_number)
            .not("queue_number", "is", null);

        if (waitingError) throw waitingError;

        if (peopleAheadElement) {
            peopleAheadElement.textContent =
                String(waitingItems?.length || 0);
        }

        if (queueWindowElement) {
            queueWindowElement.textContent = "Pending";
        }

    } catch (error) {
        console.error("Queue status error:", error);

        queueStatusText.textContent =
            "Unable to load queue status. Please try again.";
    }
}

// ==========================================
// LOAD SERVICES FROM SUPABASE
// ==========================================


async function loadServices() {
    const serviceSelects = [
        document.getElementById("appointmentService"),
        document.getElementById("walkInService")
    ].filter(Boolean);

    const appointmentPrice = document.getElementById("servicePrice");

    if (serviceSelects.length === 0) return;

    function formatServicePrice(price) {
        if (price === null || price === undefined || price === "") {
            return "Price not specified";
        }

        return `₱${Number(price).toFixed(2)}`;
    }

    function updateSelectedServicePrice(select) {
        if (!appointmentPrice || select.id !== "appointmentService") return;

        const selectedOption = select.selectedOptions[0];

        if (!select.value || !selectedOption) {
            appointmentPrice.textContent = "Select a service to view its fee.";
            return;
        }

        appointmentPrice.textContent =
            "Service fee: " + formatServicePrice(
                selectedOption.dataset.price
            );
    }

    try {
        const { data: services, error } = await window.supabaseClient
            .from("tbl_services")
            .select("service_id, service_name, service_status, service_price")
            .eq("service_status", "Active")
            .order("service_name");

        if (error) throw error;

        serviceSelects.forEach(select => {
            select.innerHTML = `
                <option value="">Select a service</option>
            `;

            if (!services || services.length === 0) {
                select.innerHTML = `
                    <option value="">No services available</option>
                `;
                return;
            }

            services.forEach(service => {
                const option = document.createElement("option");

                option.value = service.service_id;
                option.dataset.price =
                    service.service_price ?? "";

                option.textContent =
                    `${service.service_name} — ${formatServicePrice(service.service_price)}`;

                select.appendChild(option);
            });

            updateSelectedServicePrice(select);

            if (select.id === "appointmentService") {
                select.addEventListener("change", function () {
                    updateSelectedServicePrice(select);
                });
            }
        });

        console.log("Services and prices loaded successfully:", services);

    } catch (error) {
        console.error("Error loading services:", error);

        serviceSelects.forEach(select => {
            select.innerHTML = `
                <option value="">Unable to load services</option>
            `;
        });

        if (appointmentPrice) {
            appointmentPrice.textContent =
                "Unable to load service fees. Please refresh the page.";
        }
    }
}

// Run when the page finishes loading
document.addEventListener("DOMContentLoaded", loadServices);

// ========================================
// TEST SUPABASE DATABASE CONNECTION
// ========================================

async function testSupabaseConnection() {
    console.log("Client check:", window.supabaseClient);
    const { data, error } = await window.supabaseClient
        .from("tbl_services")
        .select("*")
        .limit(1);

    if (error) {
        console.error("Database test failed:", error.message);
        return;
    }

    console.log("Database test successful!");
    console.log("Services returned:", data);
}

testSupabaseConnection();


const dashboardPage = window.location.pathname.endsWith(
  "/student-dashboard.html"
);

if (dashboardPage) {
  (async function () {
    const { data, error } =
      await window.supabaseClient.auth.getUser();

    if (error || !data.user) {
      localStorage.removeItem("studentNumber");
      localStorage.removeItem("studentEmail");
      localStorage.removeItem("studentName");

      window.location.href = "index.html";
    }
  })();
}


/* ==========================================
   LOAD MY APPOINTMENTS
========================================== */

async function loadMyAppointments() {
    const appointmentList = document.getElementById("appointmentList");
    const emptyState = document.getElementById("noAppointments");

    // Run only on My Appointments page
    if (!appointmentList) return;

    appointmentList.innerHTML = "<p>Loading appointments...</p>";

    const studentNumber = localStorage.getItem("studentNumber");

    if (!studentNumber) {
        window.location.href = "index.html";
        return;
    }

    try {
        const { data: student, error: studentError } = await window.supabaseClient
            .from("tbl_student")
            .select("student_ID")
            .eq("student_number", studentNumber)
            .single();

        if (studentError || !student) {
            console.error("Unable to find student record:", studentError);
            appointmentList.innerHTML =
                "<p>Unable to identify your student account.</p>";
            return;
        }

        const { data: appointments, error: appointmentError } =
            await window.supabaseClient
                .from("tbl_appointments")
                .select(`
                    appointment_id,
                    appointment_date,
                    appointment_time,
                    purpose,
                    status,
                    tbl_services ( service_name )
                `)
                .eq("student_ID", student.student_ID)
                .order("appointment_date", { ascending: false });

        if (appointmentError) {
            console.error("Unable to load appointments:", appointmentError);
            appointmentList.innerHTML =
                "<p>Unable to load appointments. Please try again later.</p>";
            return;
        }

        appointmentList.innerHTML = "";

        if (!appointments || appointments.length === 0) {
            if (emptyState) emptyState.style.display = "block";
            return;
        }

        if (emptyState) emptyState.style.display = "none";

        for (const appointment of appointments) {
            const card = document.createElement("div");
            card.className = "appointment-card";

            const header = document.createElement("div");
            header.className = "appointment-header";

            const title = document.createElement("h2");
            title.textContent =
                appointment.tbl_services?.service_name || "Registrar Service";

            const status = document.createElement("span");
            const statusText = appointment.status || "Pending";
            status.className =
                "status-badge " + statusText.toLowerCase().replace(/\s+/g, "-");
            status.textContent = statusText;

            header.append(title, status);

            const details = document.createElement("div");
            details.className = "appointment-details";

            function addDetail(label, value) {
                const item = document.createElement("div");
                const labelElement = document.createElement("span");
                labelElement.className = "detail-label";
                labelElement.textContent = label;

                const valueElement = document.createElement("strong");
                valueElement.textContent = value || "--";

                item.append(labelElement, valueElement);
                details.appendChild(item);
            }

            addDetail("Date", appointment.appointment_date);
            addDetail("Time", appointment.appointment_time);
            addDetail("Purpose", appointment.purpose);

            card.append(header, details);
            appointmentList.appendChild(card);
        }

    } catch (error) {
        console.error("Unexpected appointment history error:", error);
        appointmentList.innerHTML =
            "<p>Something went wrong while loading appointments.</p>";
    }
}

document.addEventListener("DOMContentLoaded", loadMyAppointments);
