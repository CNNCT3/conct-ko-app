import { fileURLToPath } from 'node:url';
export default { root: fileURLToPath(new URL('..', import.meta.url)), resolve: { alias: { '@supabase/supabase-js': fileURLToPath(new URL('./mock-supabase.js', import.meta.url)) } }, define: { 'import.meta.env.VITE_SUPABASE_URL': '"http://mock"', 'import.meta.env.VITE_SUPABASE_ANON_KEY': '"mock"' } };
