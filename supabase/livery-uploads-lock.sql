-- Rodar so depois que o formulario novo estiver no ar: pinturas novas passam a entrar apenas pela funcao livery-upload (.zip).
begin;
drop policy if exists "liveries insert own" on public.liveries;
revoke insert on public.liveries from authenticated;
commit;
