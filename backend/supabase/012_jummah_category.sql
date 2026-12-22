-- Jummah (fredagsbønn) som egen aktivitetskategori, ved siden av Moskébesøk.
insert into public.categories (slug, name_no, name_en, icon)
values ('jummah', 'Jummah (fredagsbønn)', 'Jumu''ah (Friday prayer)', 'star.crescent.fill')
on conflict (slug) do update
  set name_no = excluded.name_no,
      name_en = excluded.name_en,
      icon    = excluded.icon,
      active  = true;
