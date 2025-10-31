import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://awahoimrzvvbwgqykbdg.supabase.co';
const supabaseAnonKey = 'KEY';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
