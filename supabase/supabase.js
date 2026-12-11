// Supabase configuration
const SUPABASE_URL = "https://bnjsoyppdgysfxdrdzmp.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_GYEG2-mwP6yKeqxzXc3jWQ_FlN9QarN";

// Create the Supabase client
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

// Make the client available to our other JavaScript files
window.supabaseClient = supabaseClient;

console.log("Supabase client initialized successfully!");

