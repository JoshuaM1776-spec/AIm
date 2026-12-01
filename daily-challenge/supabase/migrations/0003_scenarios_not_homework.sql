-- Daily Challenge 0003: scenarios, not homework.
-- * The case file: one to three documents to examine (a letter, a note, a table of figures, a log,
--   someone's account), shown on its own story card between The Situation and The Constraints.
-- * The gut call: before investigating, one tap on "what's your instinct?"; when submitting, the
--   final call. Results show how many people's instincts changed once they had investigated.
-- * The reply: the written response is an in-character reply to someone in the scenario.
-- * The reveal: what actually happened, or what most people miss, shown only after submitting.
-- Approval now also requires a case file, a reply and a reveal (Challenge Standard 1.1, section 19).

-- ---------------------------------------------------------------------------------------------
-- Story cards: a sixth kind, the case file, third in order
-- ---------------------------------------------------------------------------------------------
alter table public.challenge_cards drop constraint challenge_cards_position_check;
alter table public.challenge_cards drop constraint challenge_cards_kind_check;
update public.challenge_cards set position = position + 10 where position >= 3;   -- avoid clashes while renumbering
update public.challenge_cards set position = position - 9 where position >= 13;
insert into public.challenge_cards (challenge_id, position, kind)
  select id, 3, 'evidence' from public.challenges on conflict do nothing;
alter table public.challenge_cards add constraint challenge_cards_position_check check (position between 1 and 6);
alter table public.challenge_cards add constraint challenge_cards_kind_check
  check (kind in ('role', 'situation', 'evidence', 'constraints', 'investigation', 'decision'));
alter table public.attempts drop constraint attempts_card_position_check;
update public.attempts set card_position = card_position + 1 where card_position >= 3;  -- keep people on the same card
alter table public.attempts add constraint attempts_card_position_check check (card_position between 1 and 6);

-- ---------------------------------------------------------------------------------------------
-- New content
-- ---------------------------------------------------------------------------------------------
create table public.challenge_evidence (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  position smallint not null,
  kind text not null check (kind in ('letter', 'note', 'report', 'table', 'log', 'testimony', 'notice', 'excerpt', 'map')),
  title text not null check (char_length(title) between 2 and 120),
  source text not null default '' check (char_length(source) <= 160),   -- who it is from, or where it came from
  body text not null default '' check (char_length(body) <= 2500),
  table_data jsonb,  -- { "columns": ["..."], "rows": [["..."]] } for a table
  image jsonb,       -- for a map: { "key": "street-map", "alt": "..." }
  is_fictional boolean not null default true,  -- part of the invented scenario, not a real historical document
  unique (challenge_id, position)
);

alter table public.challenges
  -- { "question": "Before you investigate: what's your instinct?", "options": [{ "id": "accept", "label": "Accept the offer" }, ...] }
  add column gut_call jsonb check (gut_call is null or (jsonb_typeof(gut_call -> 'options') = 'array'
                                   and jsonb_array_length(gut_call -> 'options') between 2 and 4)),
  -- { "title": "Your reply to Valerius", "to": "Gaius Valerius Celer", "prompt": "He will read your first few sentences closely..." }
  add column reply jsonb;

-- Shown only to people who have submitted (and to editors).
create table public.challenge_reveals (
  challenge_id uuid primary key references public.challenges (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  body text not null check (char_length(body) between 10 and 4000),
  further_reading jsonb not null default '[]'  -- [{ "title": "...", "url": "https://...", "note": "..." }]
);

alter table public.attempts
  add column gut_call text check (gut_call is null or gut_call ~ '^[a-z0-9-]{1,30}$'),
  add column gut_call_at timestamptz,
  add column final_call text check (final_call is null or final_call ~ '^[a-z0-9-]{1,30}$'),
  add column final_call_at timestamptz;

alter table public.challenge_evidence enable row level security;
alter table public.challenge_reveals enable row level security;
create policy "admins read evidence" on public.challenge_evidence for select using (public.is_admin());
create policy "admins read reveals" on public.challenge_reveals for select using (public.is_admin());
revoke insert, update, delete, truncate on public.challenge_evidence, public.challenge_reveals from anon, authenticated;
revoke all on public.challenge_evidence, public.challenge_reveals from anon;

-- ---------------------------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------------------------
create or replace function public._challenge_json(cid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', c.id, 'number', c.number, 'slug', c.slug, 'title', c.title, 'summary', c.summary,
    'subjects', to_jsonb(c.subjects), 'scenario_kind', c.scenario_kind, 'scenario_note', c.scenario_note,
    'challenge_type', c.challenge_type, 'research_minutes', c.research_minutes,
    'role', jsonb_build_object('title', c.role_title, 'body', c.role_body),
    'situation', c.situation, 'final_task', c.final_task, 'expectations', c.expectations,
    'gut_call', c.gut_call, 'reply', c.reply,
    'status', c.status, 'release_date', public._release_date(c.id),
    'is_open', c.id = public._current_challenge(),
    'closes_at', case when c.id = public._current_challenge() then public._closes_at() end,
    'cards', coalesce((select jsonb_agg(jsonb_build_object('position', k.position, 'kind', k.kind, 'image', k.image) order by k.position)
                        from public.challenge_cards k where k.challenge_id = c.id), '[]'),
    'evidence', coalesce((select jsonb_agg(jsonb_build_object('kind', v.kind, 'title', v.title, 'source', v.source, 'body', v.body,
                            'table', v.table_data, 'image', v.image, 'is_fictional', v.is_fictional) order by v.position)
                          from public.challenge_evidence v where v.challenge_id = c.id), '[]'),
    'constraints', coalesce((select jsonb_agg(jsonb_build_object('label', x.label, 'detail', x.detail, 'icon', x.icon) order by x.position)
                              from public.challenge_constraints x where x.challenge_id = c.id), '[]'),
    'investigation', coalesce((select jsonb_agg(jsonb_build_object('title', a.title,
                         'questions', coalesce((select jsonb_agg(q.text order by q.position) from public.investigation_questions q where q.area_id = a.id), '[]'))
                         order by a.position)
                       from public.investigation_areas a where a.challenge_id = c.id), '[]')
  )
  from public.challenges c where c.id = cid
$$;

create or replace function public._attempt_json(aid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', a.id, 'challenge_id', a.challenge_id, 'difficulty', a.difficulty,
    'status', case when a.status = 'active' and a.challenge_id is distinct from public._current_challenge() then 'expired' else a.status end,
    'card_position', a.card_position, 'briefing_done', a.briefing_done,
    'gut_call', a.gut_call, 'final_call', a.final_call,
    'started_at', a.started_at, 'submitted_at', a.submitted_at, 'updated_at', a.updated_at,
    'drafts', coalesce((select jsonb_object_agg(d.kind, jsonb_build_object('body', d.body, 'updated_at', d.updated_at))
                         from public.drafts d where d.attempt_id = a.id), '{}'),
    'submissions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'kind', s.kind, 'body', s.body, 'word_count', s.word_count, 'difficulty', s.difficulty,
        'created_at', s.created_at,
        'evaluation', (select jsonb_build_object('id', e.id, 'status', e.status, 'understanding', e.understanding,
                         'reasoning', e.reasoning, 'clarity', e.clarity, 'organization', e.organization,
                         'overall', e.overall, 'feedback', e.feedback, 'provider', e.provider, 'model', e.model,
                         'error_code', e.error_code, 'completed_at', e.completed_at, 'started_at', e.started_at)
                       from public.evaluations e where e.submission_id = s.id)
      ) order by s.created_at) from public.submissions s where s.attempt_id = a.id), '[]'),
    'shared', (select jsonb_build_object('id', r.id, 'display_name', r.display_name, 'title', r.title,
                 'submission_id', r.submission_id, 'hidden', r.hidden, 'created_at', r.created_at)
               from public.community_responses r where r.submission_id in (select id from public.submissions where attempt_id = a.id)),
    'feedback', (select jsonb_build_object('rating', f.rating, 'comment', f.comment)
                   from public.challenge_feedback f where f.user_id = a.user_id and f.challenge_id = a.challenge_id)
  )
  from public.attempts a where a.id = aid
$$;

-- The reveal: for people who have submitted their response, and for editors.
create or replace function public.get_reveal(p_number integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare u uuid := public._uid(); cid uuid := public._challenge_by_number(p_number);
begin
  if not public.is_admin() and not exists (select 1 from public.submissions where user_id = u and challenge_id = cid) then
    perform public._fail('submit_first', 'Submit your response to see the reveal.');
  end if;
  return (select jsonb_build_object('title', r.title, 'body', r.body, 'further_reading', r.further_reading)
            from public.challenge_reveals r where r.challenge_id = cid);
end $$;

-- ---------------------------------------------------------------------------------------------
-- The gut call and the final call
-- ---------------------------------------------------------------------------------------------
-- p_stage 'gut': your first instinct, before investigating. Recorded once; it can't be changed later.
--   Besides the challenge's options, 'unsure' is allowed.
-- p_stage 'final': your call when you submit. Can be changed until the response is submitted.
--   Besides the challenge's options, 'other' is allowed.
create or replace function public.record_call(p_attempt uuid, p_stage text, p_option text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.attempts := public._own_attempt(p_attempt); g jsonb;
begin
  select gut_call into g from public.challenges where id = a.challenge_id;
  if g is null then perform public._fail('no_gut_call'); end if;
  if p_stage not in ('gut', 'final') then perform public._fail('invalid_stage'); end if;
  if not (exists (select 1 from jsonb_array_elements(g -> 'options') o where o ->> 'id' = p_option)
          or (p_stage = 'gut' and p_option = 'unsure') or (p_stage = 'final' and p_option = 'other')) then
    perform public._fail('invalid_option');
  end if;
  perform public._require_open(a.challenge_id);
  if exists (select 1 from public.submissions where attempt_id = a.id and kind = 'initial') then
    perform public._fail('already_submitted', 'Your response has already been submitted.');
  end if;
  if p_stage = 'gut' then
    if a.gut_call is not null then
      if a.gut_call = p_option then return public._attempt_json(a.id); end if;  -- the same tap twice
      perform public._fail('already_called', 'Your first instinct is already recorded.');
    end if;
    update public.attempts set gut_call = p_option, gut_call_at = now(), updated_at = now() where id = a.id;
  else
    update public.attempts set final_call = p_option, final_call_at = now(), updated_at = now() where id = a.id;
  end if;
  return public._attempt_json(a.id);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Results: instincts against final calls. Shown once enough people have made both, like the
-- score distribution, so a handful of people can't be singled out.
-- ---------------------------------------------------------------------------------------------
create or replace function public.challenge_stats(p_number integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare u uuid := auth.uid(); cid uuid := public._challenge_by_number(p_number); threshold integer := 10;
        n_sub integer; n_eval integer; avg_score numeric; med numeric; mine integer; g jsonb; n_calls integer; my_gut text; my_final text;
begin
  select count(distinct s.user_id) into n_sub from public.submissions s where s.challenge_id = cid and s.kind = 'initial';
  select count(*), avg(e.overall), percentile_cont(0.5) within group (order by e.overall)
    into n_eval, avg_score, med
    from public.submissions s join public.evaluations e on e.submission_id = s.id
   where s.challenge_id = cid and s.kind = 'initial' and e.status = 'complete';
  if u is not null then
    select e.overall into mine from public.submissions s join public.evaluations e on e.submission_id = s.id
     where s.challenge_id = cid and s.kind = 'initial' and s.user_id = u and e.status = 'complete';
    select a.gut_call, a.final_call into my_gut, my_final from public.attempts a where a.user_id = u and a.challenge_id = cid;
  end if;
  select gut_call into g from public.challenges where id = cid;
  select count(*) into n_calls from public.attempts a
   where a.challenge_id = cid and a.status = 'submitted' and a.gut_call is not null and a.final_call is not null;
  return jsonb_build_object(
    'submitted', n_sub, 'evaluated', n_eval, 'threshold', threshold, 'your_score', mine,
    'average', case when n_eval >= threshold then round(avg_score) end,
    'median', case when n_eval >= threshold then round(med) end,
    'distribution', case when n_eval >= threshold then (
      select jsonb_agg(jsonb_build_object('from', b * 10, 'to', least(b * 10 + 9, 100), 'count', coalesce(cnt, 0)) order by b)
        from generate_series(0, 9) b
        left join (select least(e.overall / 10, 9) as bucket, count(*) as cnt
                     from public.submissions s join public.evaluations e on e.submission_id = s.id
                    where s.challenge_id = cid and s.kind = 'initial' and e.status = 'complete' group by 1) h on h.bucket = b
    ) end,
    'calls', case when g is null then null else jsonb_build_object(
      'options', g -> 'options', 'responded', n_calls,
      'yours', jsonb_build_object('gut', my_gut, 'final', my_final),
      'gut', case when n_calls >= threshold then (select jsonb_object_agg(x.k, x.n) from (select a.gut_call k, count(*) n from public.attempts a
               where a.challenge_id = cid and a.status = 'submitted' and a.gut_call is not null and a.final_call is not null group by 1) x) end,
      'final', case when n_calls >= threshold then (select jsonb_object_agg(x.k, x.n) from (select a.final_call k, count(*) n from public.attempts a
               where a.challenge_id = cid and a.status = 'submitted' and a.gut_call is not null and a.final_call is not null group by 1) x) end,
      'changed', case when n_calls >= threshold then (select count(*) from public.attempts a
               where a.challenge_id = cid and a.status = 'submitted' and a.gut_call is not null and a.final_call is not null
                 and a.gut_call <> 'unsure' and a.final_call <> a.gut_call) end
    ) end
  );
end $$;

-- ---------------------------------------------------------------------------------------------
-- Editing
-- ---------------------------------------------------------------------------------------------
create or replace function public._save_challenge(p_doc jsonb, u uuid) returns uuid
language plpgsql as $$
declare cid uuid := nullif(p_doc ->> 'id', '')::uuid; num integer;
        item jsonb; v_area uuid; i integer; ref jsonb := coalesce(p_doc -> 'reference', '{}');
        kinds text[] := array['role', 'situation', 'evidence', 'constraints', 'investigation', 'decision'];
        q_type text := coalesce(nullif(p_doc ->> 'challenge_type', ''), 'decide');
        minutes smallint := nullif(p_doc ->> 'research_minutes', '')::smallint;
        gut jsonb := case when jsonb_typeof(p_doc -> 'gut_call') = 'object' then p_doc -> 'gut_call' end;
        rep jsonb := case when jsonb_typeof(p_doc -> 'reply') = 'object' then p_doc -> 'reply' end;
        rev jsonb := case when jsonb_typeof(p_doc -> 'reveal') = 'object' then p_doc -> 'reveal' end;
begin
  num := coalesce(nullif(p_doc ->> 'number', '')::integer, (select coalesce(max(number), 0) + 1 from public.challenges));
  if jsonb_array_length(coalesce(p_doc -> 'constraints', '[]')) not between 2 and 6 then
    perform public._fail('invalid_challenge', 'A challenge needs 2 to 6 constraints.');
  end if;
  if jsonb_array_length(coalesce(p_doc -> 'investigation', '[]')) not between 2 and 5 then
    perform public._fail('invalid_challenge', 'A challenge needs 2 to 5 areas of investigation.');
  end if;
  if jsonb_array_length(coalesce(p_doc -> 'evidence', '[]')) > 3 then
    perform public._fail('invalid_challenge', 'A case file holds at most 3 documents.');
  end if;
  if gut is not null then
    if jsonb_typeof(gut -> 'options') <> 'array' or jsonb_array_length(gut -> 'options') not between 2 and 4
       or exists (select 1 from jsonb_array_elements(gut -> 'options') o
                   where coalesce(o ->> 'id', '') !~ '^[a-z0-9-]{1,30}$' or o ->> 'id' in ('unsure', 'other')
                      or char_length(coalesce(o ->> 'label', '')) not between 2 and 60) then
      perform public._fail('invalid_challenge', 'A gut call needs 2 to 4 options, each with a short label.');
    end if;
    gut := jsonb_build_object('question', left(coalesce(nullif(btrim(gut ->> 'question'), ''), 'Before you investigate: what''s your instinct?'), 140),
                              'options', gut -> 'options');
  end if;
  if rep is not null then
    if char_length(coalesce(rep ->> 'title', '')) not between 2 and 80 or char_length(coalesce(rep ->> 'to', '')) > 80
       or char_length(coalesce(rep ->> 'prompt', '')) > 400 then
      perform public._fail('invalid_challenge', 'The reply needs a title (up to 80 characters), who it is to, and a prompt (up to 400).');
    end if;
    rep := jsonb_build_object('title', btrim(rep ->> 'title'), 'to', btrim(coalesce(rep ->> 'to', '')), 'prompt', btrim(coalesce(rep ->> 'prompt', '')));
  end if;
  if cid is null then
    insert into public.challenges (number, slug, title, summary, subjects, scenario_kind, scenario_note, role_title, role_body,
                                   situation, final_task, expectations, created_by, challenge_type, research_minutes, quality, gut_call, reply)
    values (num, p_doc ->> 'slug', p_doc ->> 'title', p_doc ->> 'summary',
            array(select jsonb_array_elements_text(coalesce(p_doc -> 'subjects', '[]'))),
            coalesce(p_doc ->> 'scenario_kind', 'fictional'), coalesce(p_doc ->> 'scenario_note', ''),
            p_doc #>> '{role,title}', p_doc #>> '{role,body}', p_doc ->> 'situation', p_doc ->> 'final_task',
            p_doc -> 'expectations', u, q_type, minutes, p_doc -> 'quality', gut, rep)
    returning id into cid;
  else
    update public.challenges set number = num, slug = p_doc ->> 'slug', title = p_doc ->> 'title', summary = p_doc ->> 'summary',
           subjects = array(select jsonb_array_elements_text(coalesce(p_doc -> 'subjects', '[]'))),
           scenario_kind = coalesce(p_doc ->> 'scenario_kind', 'fictional'), scenario_note = coalesce(p_doc ->> 'scenario_note', ''),
           role_title = p_doc #>> '{role,title}', role_body = p_doc #>> '{role,body}', situation = p_doc ->> 'situation',
           final_task = p_doc ->> 'final_task', expectations = p_doc -> 'expectations',
           challenge_type = q_type, research_minutes = minutes, gut_call = gut, reply = rep,
           quality = case when p_doc ? 'quality' then p_doc -> 'quality' else quality end,
           editorial_status = case when status = 'draft' and editorial_status = 'approved' then 'needs_revision' else editorial_status end,
           approved_at = case when status = 'draft' and editorial_status = 'approved' then null else approved_at end,
           updated_at = now()
     where id = cid;
    if not found then perform public._fail('challenge_not_found'); end if;
  end if;
  delete from public.challenge_cards where challenge_id = cid;
  for i in 1..6 loop
    insert into public.challenge_cards (challenge_id, position, kind, image, direction)
    values (cid, i, kinds[i],
            (select c -> 'image' from jsonb_array_elements(coalesce(p_doc -> 'cards', '[]')) c where c ->> 'kind' = kinds[i] limit 1),
            left(coalesce(p_doc -> 'card_directions' ->> kinds[i],
                          (select c ->> 'direction' from jsonb_array_elements(coalesce(p_doc -> 'cards', '[]')) c where c ->> 'kind' = kinds[i] limit 1),
                          ''), 600));
  end loop;
  delete from public.challenge_evidence where challenge_id = cid;
  i := 0;
  for item in select * from jsonb_array_elements(coalesce(p_doc -> 'evidence', '[]')) loop
    i := i + 1;
    if item ->> 'kind' = 'table' and (jsonb_typeof(item -> 'table' -> 'columns') <> 'array'
         or jsonb_array_length(item -> 'table' -> 'columns') not between 1 and 8
         or jsonb_typeof(item -> 'table' -> 'rows') <> 'array' or jsonb_array_length(item -> 'table' -> 'rows') not between 1 and 20) then
      perform public._fail('invalid_challenge', 'A table needs 1 to 8 columns and 1 to 20 rows.');
    end if;
    insert into public.challenge_evidence (challenge_id, position, kind, title, source, body, table_data, image, is_fictional)
    values (cid, i, coalesce(item ->> 'kind', 'note'), item ->> 'title', coalesce(item ->> 'source', ''), coalesce(item ->> 'body', ''),
            case when item ->> 'kind' = 'table' then item -> 'table' end,
            case when jsonb_typeof(item -> 'image') = 'object' then item -> 'image' end,
            coalesce((item ->> 'is_fictional')::boolean, true));
  end loop;
  delete from public.challenge_constraints where challenge_id = cid;
  i := 0;
  for item in select * from jsonb_array_elements(p_doc -> 'constraints') loop
    i := i + 1;
    insert into public.challenge_constraints (challenge_id, position, label, detail, icon)
    values (cid, i, item ->> 'label', coalesce(item ->> 'detail', ''), coalesce(nullif(item ->> 'icon', ''), 'circle'));
  end loop;
  delete from public.investigation_areas where challenge_id = cid;
  i := 0;
  for item in select * from jsonb_array_elements(p_doc -> 'investigation') loop
    i := i + 1;
    if jsonb_array_length(coalesce(item -> 'questions', '[]')) not between 1 and 3 then
      perform public._fail('invalid_challenge', 'Each area of investigation needs 1 to 3 questions.');
    end if;
    insert into public.investigation_areas (challenge_id, position, title) values (cid, i, item ->> 'title') returning id into v_area;
    insert into public.investigation_questions (area_id, position, text, priority)
    select v_area, q.ord,
           case when jsonb_typeof(q.val) = 'string' then q.val #>> '{}' else q.val ->> 'text' end,
           case when jsonb_typeof(q.val) = 'object' and q.val ->> 'priority' = 'exploratory' then 'exploratory' else 'essential' end
      from jsonb_array_elements(item -> 'questions') with ordinality q(val, ord);
  end loop;
  insert into public.challenge_reference (challenge_id, background, approaches, misconceptions, evaluator_notes, sources,
      core_knowledge, uncertainties, investigation_map, critical_reasoning, evidence_expectations, fairness_notes, difficulty_guide)
  values (cid, coalesce(ref ->> 'background', ''), coalesce(ref -> 'approaches', '[]'), coalesce(ref -> 'misconceptions', '[]'),
          coalesce(ref ->> 'evaluator_notes', ''), coalesce(ref -> 'sources', '[]'),
          coalesce(ref ->> 'core_knowledge', ''), coalesce(ref ->> 'uncertainties', ''), coalesce(ref ->> 'investigation_map', ''),
          coalesce(ref ->> 'critical_reasoning', ''), coalesce(ref ->> 'evidence_expectations', ''), coalesce(ref ->> 'fairness_notes', ''),
          coalesce(ref -> 'difficulty_guide', '{}'))
  on conflict (challenge_id) do update set background = excluded.background, approaches = excluded.approaches,
     misconceptions = excluded.misconceptions, evaluator_notes = excluded.evaluator_notes, sources = excluded.sources,
     core_knowledge = excluded.core_knowledge, uncertainties = excluded.uncertainties, investigation_map = excluded.investigation_map,
     critical_reasoning = excluded.critical_reasoning, evidence_expectations = excluded.evidence_expectations,
     fairness_notes = excluded.fairness_notes, difficulty_guide = excluded.difficulty_guide;
  if rev is not null and btrim(coalesce(rev ->> 'body', '')) <> '' then
    insert into public.challenge_reveals (challenge_id, title, body, further_reading)
    values (cid, coalesce(nullif(btrim(rev ->> 'title'), ''), 'The reveal'), btrim(rev ->> 'body'),
            case when jsonb_typeof(rev -> 'further_reading') = 'array' then rev -> 'further_reading' else '[]' end)
    on conflict (challenge_id) do update set title = excluded.title, body = excluded.body, further_reading = excluded.further_reading;
  else
    delete from public.challenge_reveals where challenge_id = cid;
  end if;
  return cid;
end $$;

create or replace function public.admin_get_challenge(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public._require_admin();
  if not exists (select 1 from public.challenges where id = p_id) then perform public._fail('challenge_not_found'); end if;
  return public._challenge_json(p_id)
    || (select jsonb_build_object('origin', c.origin, 'editorial_status', c.editorial_status, 'quality', c.quality,
          'approved_at', c.approved_at, 'quality_problem', public._quality_problem(c.quality))
        from public.challenges c where c.id = p_id)
    || jsonb_build_object(
      'reference', public._reference_json(p_id),
      'reveal', (select jsonb_build_object('title', r.title, 'body', r.body, 'further_reading', r.further_reading)
                   from public.challenge_reveals r where r.challenge_id = p_id),
      'card_directions', coalesce((select jsonb_object_agg(k.kind, k.direction) from public.challenge_cards k where k.challenge_id = p_id), '{}'),
      'question_priorities', coalesce((select jsonb_agg((select coalesce(jsonb_agg(q.priority order by q.position), '[]')
                                 from public.investigation_questions q where q.area_id = a.id) order by a.position)
                               from public.investigation_areas a where a.challenge_id = p_id), '[]'),
      'feedback', public._feedback_summary(p_id),
      'feedback_comments', coalesce((select jsonb_agg(jsonb_build_object('rating', f.rating, 'comment', f.comment, 'created_at', f.created_at)
                                       order by f.updated_at desc)
                                     from public.challenge_feedback f where f.challenge_id = p_id and f.comment <> ''), '[]'));
end $$;

-- Approval: the standard's bar, now including the structure that makes a scenario rather than homework.
create or replace function public.admin_set_editorial(p_id uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid := public._require_admin(); c public.challenges; problem text; unverified integer;
begin
  if p_status not in ('approved', 'needs_revision', 'rejected', 'pending_verification') then perform public._fail('invalid_status'); end if;
  select * into c from public.challenges where id = p_id for update;
  if c.id is null then perform public._fail('challenge_not_found'); end if;
  if p_status = 'approved' then
    if not exists (select 1 from public.challenge_evidence where challenge_id = p_id) then
      perform public._fail('needs_case_file', 'Add a case file: at least one document to examine.');
    end if;
    if c.reply is null then
      perform public._fail('needs_reply', 'Frame the response as a reply to someone in the scenario.');
    end if;
    if not exists (select 1 from public.challenge_reveals where challenge_id = p_id) then
      perform public._fail('needs_reveal', 'Add the reveal people see after submitting.');
    end if;
    if not exists (select 1 from public.challenge_reference where challenge_id = p_id and btrim(background) <> '') then
      perform public._fail('needs_reference', 'Add the factual reference guide for the evaluator before approving.');
    end if;
    select count(*) into unverified from public.challenge_reference r, jsonb_array_elements(r.sources) s
     where r.challenge_id = p_id and coalesce((s ->> 'critical')::boolean, false) and not coalesce((s ->> 'verified')::boolean, false);
    if unverified > 0 then
      perform public._fail('unverified', format('%s critical source%s still unverified. Verify them, or the challenge stays Pending fact verification.',
                                                unverified, case when unverified = 1 then ' is' else 's are' end));
    end if;
    problem := public._quality_problem(c.quality);
    if problem is not null then perform public._fail('quality_bar', problem); end if;
  end if;
  if p_status <> 'approved' and c.status = 'published' then
    perform public._fail('published', 'Unpublish the challenge before changing its editorial status.');
  end if;
  update public.challenges set editorial_status = p_status,
         approved_by = case when p_status = 'approved' then u end, approved_at = case when p_status = 'approved' then now() end,
         updated_at = now()
   where id = p_id;
  return public.admin_get_challenge(p_id);
end $$;

-- The story position now runs to 6.
create or replace function public.update_attempt(p_attempt uuid, p_card_position integer default null,
  p_briefing_done boolean default null, p_difficulty text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.attempts := public._own_attempt(p_attempt);
begin
  if p_card_position is not null and p_card_position not between 1 and 6 then perform public._fail('invalid_position'); end if;
  if p_difficulty is not null then
    if p_difficulty not in ('easy', 'moderate', 'hard') then perform public._fail('invalid_difficulty'); end if;
    if a.status <> 'active' or a.challenge_id is distinct from public._current_challenge() then
      perform public._fail('difficulty_locked', 'Difficulty is fixed once you submit.');
    end if;
  end if;
  update public.attempts set
    card_position = coalesce(p_card_position, card_position),
    briefing_done = briefing_done or coalesce(p_briefing_done, false),
    difficulty = coalesce(p_difficulty, difficulty),
    updated_at = now()
  where id = a.id;
  return public._attempt_json(a.id);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.app_today(), public.is_admin(), public.get_today(), public.get_challenge(integer),
  public.challenge_stats(integer) to anon, authenticated;
grant execute on function public.my_state(), public.update_profile(text, text),
  public.start_attempt(integer, text), public.get_attempt(integer),
  public.update_attempt(uuid, integer, boolean, text), public.record_call(uuid, text, text),
  public.save_draft(uuid, text, text), public.submit_response(uuid, text, text, uuid),
  public.publish_response(uuid, text, text), public.unpublish_response(uuid),
  public.list_community(integer, text, integer, integer), public.report_response(uuid, text, text),
  public.my_progress(), public.my_library(), public.rate_challenge(integer, integer, text), public.get_reveal(integer),
  public.admin_list_challenges(), public.admin_get_challenge(uuid), public.admin_save_challenge(jsonb),
  public.admin_set_status(uuid, text), public.admin_set_editorial(uuid, text), public.admin_schedule(uuid, date),
  public.admin_list_responses(uuid), public.admin_update_response(uuid, text, integer, boolean, boolean)
  to authenticated;
grant execute on function public.eval_claim(uuid, uuid, integer, integer),
  public.eval_complete(uuid, jsonb, jsonb, text, text, integer, integer),
  public.eval_fail(uuid, text, text, text),
  public.gen_claim(uuid, integer), public.gen_save_draft(uuid, bigint, jsonb, text, text, integer, integer),
  public.gen_fail(bigint, text, text, text) to service_role;
