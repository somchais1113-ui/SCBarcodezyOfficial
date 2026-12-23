create table public.scb_catalog_private (
 id boolean primary key default true check(id),
 revision bigint not null default 0,
 sources jsonb not null default '[]',
 allowed_client_id text,
 updated_at timestamptz
);
create table public.scb_catalog_history (
 revision bigint primary key, sources jsonb not null, updated_at timestamptz not null
);
create table public.scb_catalog_guest (
 id boolean primary key default true check(id),
 revision bigint not null,
 updated_at timestamptz not null,
 sources jsonb not null
);
alter table public.scb_catalog_private enable row level security;
alter table public.scb_catalog_history enable row level security;
alter table public.scb_catalog_guest enable row level security;
revoke all on public.scb_catalog_private,public.scb_catalog_history,public.scb_catalog_guest from public,anon,authenticated;
grant select on public.scb_catalog_guest to anon,authenticated;
grant select,insert,update,delete on public.scb_catalog_private,public.scb_catalog_history,public.scb_catalog_guest to service_role;
create policy scb_guest_read on public.scb_catalog_guest for select to anon,authenticated using (true);
insert into public.scb_catalog_private(id) values(true);

create function public.scb_publish_catalog(p_sources jsonb,p_expected bigint) returns bigint
language plpgsql security invoker set search_path='' as $$
declare old_row public.scb_catalog_private%rowtype; next_rev bigint; projected jsonb; now_at timestamptz:=clock_timestamp();
begin
 if jsonb_typeof(p_sources) is distinct from 'array' or jsonb_array_length(p_sources) not between 1 and 200 or pg_column_size(p_sources)>25000000 then raise exception 'Invalid catalog'; end if;
 if exists(select 1 from jsonb_array_elements(p_sources) s where jsonb_typeof(s->'records') is distinct from 'array' or coalesce(s->>'id','')='' or jsonb_array_length(s->'records')>50000) then raise exception 'Invalid source'; end if;
 if (select count(*) from jsonb_array_elements(p_sources)) <> (select count(distinct s->>'id') from jsonb_array_elements(p_sources) s) then raise exception 'Duplicate source'; end if;
 if not exists(select 1 from jsonb_array_elements(p_sources) s cross join lateral jsonb_array_elements(s->'records') r) then raise exception 'Empty catalog'; end if;
 if exists(select 1 from jsonb_array_elements(p_sources) s cross join lateral jsonb_array_elements(s->'records') r where coalesce(r->>'item','') !~ '^[0-9]{6}$' or coalesce(r->>'ean','') !~ '^[0-9]{13}$') then raise exception 'Invalid product identifier'; end if;
 select * into old_row from public.scb_catalog_private where id=true for update;
 if old_row.revision<>p_expected then raise exception 'Revision conflict' using errcode='40001'; end if;
 next_rev:=old_row.revision+1;
 select jsonb_agg(jsonb_build_object('id','shared:'||md5(s->>'id'),'name',case when nullif(s->>'url','') is not null then 'Google Sheet' else 'Reference' end||' · '||ord,'year',case when s->>'year' ~ '^20[0-9]{2}$' then s->>'year' else '' end,'revision',next_rev,'captured',coalesce(s->>'captured',''),'records',coalesce((select jsonb_agg((select jsonb_object_agg(k,coalesce(r->>k,'')) from unnest(array['item','ean','brand','title','thai','english','country','gtin1','qty1','gtin2','qty2','gtin3','qty3','gtin4','qty4','row']) k)) from jsonb_array_elements(s->'records') r),'[]'::jsonb)) order by ord) into projected from jsonb_array_elements(p_sources) with ordinality as t(s,ord);
 if old_row.revision>0 then insert into public.scb_catalog_history values(old_row.revision,old_row.sources,old_row.updated_at); end if;
 update public.scb_catalog_private set sources=p_sources,revision=next_rev,updated_at=now_at where id=true;
 insert into public.scb_catalog_guest values(true,next_rev,now_at,projected) on conflict(id) do update set revision=excluded.revision,updated_at=excluded.updated_at,sources=excluded.sources;
 return next_rev;
end $$;
revoke all on function public.scb_publish_catalog(jsonb,bigint) from public,anon,authenticated;
grant execute on function public.scb_publish_catalog(jsonb,bigint) to service_role;

