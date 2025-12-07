// Dual Supabase clients configuration for two separate Supabase projects
import { createClient } from '@supabase/supabase-js';

// FIRST PROJECT (Main)
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://wkzjovhlljeaqzoytpeb.supabase.co";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrempvdmhsbGplYXF6b3l0cGViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDkwNDY2MjIsImV4cCI6MjA2NDYyMjYyMn0.mx8PnQJaMochaPbjYUmwzlVNIULM05LUDBIM7OFFjZ8";

// Validate project configuration
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('❌ Supabase project configuration missing. Please check your environment variables.');
}

console.log('🔧 Supabase client initialized:', {
  url: SUPABASE_URL,
  key: SUPABASE_ANON_KEY.substring(0, 20) + '...',
});

// Main Supabase client (First Project)
export const supabaseMain = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});
