// supabase/functions/validate-session-note/index.ts

import { serve } from "std/http/server.ts";

// CORS headers to allow your React app to communicate with the function
const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*', // In production, change this to your app's URL
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Define the interface for the note we expect to receive
interface SessionNote {
  client_name: string;
  session_date: string;
  duration: number;
  note: string;
}

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight request
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Get the note from the request body
    const note: SessionNote = await req.json();

    // --- Validation Logic ---
    if (note.duration === undefined) {
      return new Response(
        JSON.stringify({ valid: false, error: 'Duration is required.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }
    
    if (note.duration < 15 || note.duration > 120) {
      // If validation fails, return an error
      return new Response(
        JSON.stringify({ valid: false, error: 'Duration must be between 15 and 120 minutes.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 } // We use 200 so the client processes the JSON response
      );
    }

    // If validation is successful
    return new Response(
      JSON.stringify({ valid: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (e) {
    // If there's an error processing the JSON or any other error
    const error = e as Error;
    return new Response(
      JSON.stringify({ valid: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
})
