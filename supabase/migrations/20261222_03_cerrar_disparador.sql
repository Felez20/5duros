-- El disparador de registros no se llama desde la API (aviso de seguridad de Supabase).
revoke execute on function public.registros_antes() from public, anon, authenticated;
