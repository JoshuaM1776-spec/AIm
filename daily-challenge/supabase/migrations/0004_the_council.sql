-- Daily Challenge 0004: the council, and how you think.
-- * The council: before investigating, three to five advisors in the scenario make claims. People
--   judge each from what they already know ("sure it's true", "I think it's true", "I think it's
--   false", "sure it's false"). Answers lock. Whether each claim was true, and why, is shown once
--   all are answered (or the response is submitted), never before, to anyone but editors.
-- * How you think: my_counsel() sums up the fields someone judges well, how often they are right
--   when they are sure, and the habits of thought their evaluated decisions show.
-- Approval now also needs a council with at least one true and one false claim (Standard 1.2).

-- ---------------------------------------------------------------------------------------------
-- Content and answers
-- ---------------------------------------------------------------------------------------------
create table public.challenge_claims (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  position smallint not null check (position between 1 and 5),
  speaker text not null check (char_length(speaker) between 2 and 80),     -- "Demetrius, your physician"
  claim text not null check (char_length(claim) between 10 and 300),
  is_true boolean not null,
  subject text not null default '' check (char_length(subject) <= 60),   -- one of the challenge's disciplines; '' for the case file
  basis text not null default 'knowledge' check (basis in ('knowledge', 'case_file')),  -- checked from knowledge, or from the case file
  explanation text not null default '' check (char_length(explanation) <= 700),          -- shown after answering
  source jsonb,                                                                           -- { "title": "...", "url": "https://..." }
  primary key (challenge_id, position)
);

create table public.claim_answers (
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  challenge_id uuid not null,
  position smallint not null,
  answer smallint not null check (answer in (-2, -1, 1, 2)),  -- 2 sure it's true, 1 think true, -1 think false, -2 sure it's false
  answered_at timestamptz not null default now(),
  primary key (attempt_id, position),
  foreign key (challenge_id, position) references public.challenge_claims (challenge_id, position) on delete cascade
);

alter table public.challenge_claims enable row level security;
alter table public.claim_answers enable row level security;
create policy "admins read claims" on public.challenge_claims for select using (public.is_admin());
revoke all on public.challenge_claims, public.claim_answers from anon, authenticated;
grant select on public.challenge_claims to authenticated;  -- (admins only, by the policy above)

-- ---------------------------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------------------------
-- Someone's council. Whether each claim was true (and why) is included only once they have
-- answered every claim, or submitted their response; until then, only their own answers.
create or replace function public._council_json(aid uuid) returns jsonb
language plpgsql stable as $$
declare cid uuid; n integer; answered integer; revealed boolean;
begin
  select challenge_id into cid from public.attempts where id = aid;
  select count(*) into n from public.challenge_claims where challenge_id = cid;
  if n = 0 then return null; end if;
  select count(*) into answered from public.claim_answers where attempt_id = aid;
  revealed := answered >= n or exists (select 1 from public.submissions where attempt_id = aid);
  return jsonb_build_object('complete', answered >= n, 'revealed', revealed,
    'answers', coalesce((select jsonb_agg(jsonb_build_object('position', k.position, 'answer', x.answer)
        || case when revealed then jsonb_build_object('is_true', k.is_true,
                  'correct', case when x.answer is null then null else (x.answer > 0) = k.is_true end,
                  'explanation', k.explanation, 'source', k.source) else '{}'::jsonb end
        order by k.position)
      from public.challenge_claims k
      left join public.claim_answers x on x.attempt_id = aid and x.position = k.position
      where k.challenge_id = cid and (revealed or x.answer is not null)), '[]'));
end $$;

create or replace function public._challenge_json(cid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', c.id, 'number', c.number, 'slug', c.slug, 'title', c.title, 'summary', c.summary,
    'subjects', to_jsonb(c.subjects), 'scenario_kind', c.scenario_kind, 'scenario_note', c.scenario_note,
    'challenge_type', c.challenge_type, 'research_minutes', c.research_minutes,
    'role', jsonb_build_object('title', c.role_title, 'body', c.role_body),
    'situation', c.situation, 'final_task', c.final_task, 'expectations', c.expectations,
    'gut_call', c.gut_call, 'reply', c.reply,
    -- the council's claims, without whether they are true (see _council_json and council_check)
    'council', coalesce((select jsonb_agg(jsonb_build_object('position', k.position, 'speaker', k.speaker, 'claim', k.claim,
                  'subject', k.subject, 'basis', k.basis) order by k.position)
                from public.challenge_claims k where k.challenge_id = c.id), '[]'),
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
    'council', public._council_json(a.id),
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

-- For visitors who aren't signed in: their answers live on their device. Given an answer to every
-- claim of a challenge they can see, returns whether each was true. (Anyone can do the council;
-- answering it is all this reveals.)
create or replace function public.council_check(p_number integer, p_answers jsonb) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare cid uuid := public._challenge_by_number(p_number); n integer; v text;
begin
  select count(*) into n from public.challenge_claims where challenge_id = cid;
  if n = 0 then return '[]'::jsonb; end if;
  if jsonb_typeof(p_answers) is distinct from 'object' then perform public._fail('council_incomplete'); end if;
  for i in 1..n loop
    v := p_answers ->> i::text;
    if v is null or v not in ('-2', '-1', '1', '2') then perform public._fail('council_incomplete', 'Answer every claim first.'); end if;
  end loop;
  return (select jsonb_agg(jsonb_build_object('position', k.position, 'answer', (p_answers ->> k.position::text)::integer,
            'is_true', k.is_true, 'correct', ((p_answers ->> k.position::text)::integer > 0) = k.is_true,
            'explanation', k.explanation, 'source', k.source) order by k.position)
          from public.challenge_claims k where k.challenge_id = cid);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Answering
-- ---------------------------------------------------------------------------------------------
-- One answer per claim, before submitting, while the challenge is open. It can't be changed.
create or replace function public.answer_claim(p_attempt uuid, p_position integer, p_answer integer) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.attempts := public._own_attempt(p_attempt); prev smallint;
begin
  if p_answer is null or p_answer not in (-2, -1, 1, 2) then perform public._fail('invalid_answer'); end if;
  if not exists (select 1 from public.challenge_claims where challenge_id = a.challenge_id and position = p_position) then
    perform public._fail('claim_not_found');
  end if;
  perform public._require_open(a.challenge_id);
  if exists (select 1 from public.submissions where attempt_id = a.id) then
    perform public._fail('already_submitted', 'The council is over once your response is submitted.');
  end if;
  select answer into prev from public.claim_answers where attempt_id = a.id and position = p_position;
  if prev is not null then
    if prev = p_answer then return public._attempt_json(a.id); end if;  -- the same tap twice
    perform public._fail('already_answered', 'Your answer to this claim is already recorded.');
  end if;
  insert into public.claim_answers (attempt_id, challenge_id, position, answer) values (a.id, a.challenge_id, p_position, p_answer);
  update public.attempts set updated_at = now() where id = a.id;
  return public._attempt_json(a.id);
end $$;

-- ---------------------------------------------------------------------------------------------
-- How you think: a summary across everything someone has done. Only councils whose answers have
-- been revealed count, so this never gives away a claim that is still open.
-- ---------------------------------------------------------------------------------------------
create or replace function public.my_counsel() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare u uuid := public._uid();
begin
  return (
    with revealed as (
      select a.id from public.attempts a
       where a.user_id = u
         and ((public._council_json(a.id) ->> 'revealed')::boolean)
    ), judged as (
      select k.subject, k.basis, x.answer, (x.answer > 0) = k.is_true as correct
        from revealed r
        join public.claim_answers x on x.attempt_id = r.id
        join public.challenge_claims k on k.challenge_id = x.challenge_id and k.position = x.position
    ), evals as (
      select e.feedback from public.submissions s join public.evaluations e on e.submission_id = s.id
       where s.user_id = u and s.kind = 'initial' and e.status = 'complete'
    )
    select jsonb_build_object(
      'answered', (select count(*) from judged),
      'correct', (select count(*) from judged where correct),
      'sure', jsonb_build_object('answered', (select count(*) from judged where abs(answer) = 2),
                                 'correct', (select count(*) from judged where abs(answer) = 2 and correct)),
      'leaning', jsonb_build_object('answered', (select count(*) from judged where abs(answer) = 1),
                                    'correct', (select count(*) from judged where abs(answer) = 1 and correct)),
      -- by field; '' is reading the case file
      'fields', coalesce((select jsonb_agg(jsonb_build_object('field', f, 'answered', n, 'correct', c) order by n desc, f)
                            from (select case when basis = 'case_file' then '' else subject end f, count(*) n,
                                         count(*) filter (where correct) c
                                    from judged group by 1) g), '[]'),
      'decisions', (select count(*) from evals),
      -- how many evaluated decisions showed each habit
      'habits', coalesce((select jsonb_object_agg(h, n) from (
                   select hb ->> 'habit' h, count(*) n from evals, jsonb_array_elements(coalesce(evals.feedback -> 'habits', '[]')) hb
                    group by 1) z), '{}')
    ));
end $$;

-- ---------------------------------------------------------------------------------------------
-- Results, editing and approval, with the council
-- ---------------------------------------------------------------------------------------------
create or replace function public.challenge_stats(p_number integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare u uuid := auth.uid(); cid uuid := public._challenge_by_number(p_number); threshold integer := 10;
        n_sub integer; n_eval integer; avg_score numeric; med numeric; mine integer; g jsonb; n_calls integer; my_gut text; my_final text;
        n_claims integer; n_council integer; avg_council numeric; my_council jsonb;
begin
  select count(distinct s.user_id) into n_sub from public.submissions s where s.challenge_id = cid and s.kind = 'initial';
  select count(*), avg(e.overall), percentile_cont(0.5) within group (order by e.overall)
    into n_eval, avg_score, med
    from public.submissions s join public.evaluations e on e.submission_id = s.id
   where s.challenge_id = cid and s.kind = 'initial' and e.status = 'complete';
  if u is not null then
    select e.overall into mine from public.submissions s join public.evaluations e on e.submission_id = s.id
     where s.challenge_id = cid and s.kind = 'initial' and s.user_id = u and e.status = 'complete';
    select a.gut_call, a.final_call, public._council_json(a.id) into my_gut, my_final, my_council
      from public.attempts a where a.user_id = u and a.challenge_id = cid;
  end if;
  -- the council: how many claims people judged rightly, among those who answered them all and submitted
  select count(*) into n_claims from public.challenge_claims where challenge_id = cid;
  select count(*), avg(t.right_n) into n_council, avg_council from (
    select x.attempt_id, count(*) filter (where (x.answer > 0) = k.is_true) as right_n
      from public.claim_answers x
      join public.challenge_claims k on k.challenge_id = x.challenge_id and k.position = x.position
      join public.attempts a on a.id = x.attempt_id
     where x.challenge_id = cid and a.status = 'submitted'
     group by x.attempt_id having count(*) = n_claims) t;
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
    'council', case when n_claims = 0 then null else jsonb_build_object(
      'claims', n_claims, 'responded', n_council,
      'average', case when n_council >= threshold then round(avg_council, 1) end,
      'yours', case when (my_council ->> 'revealed')::boolean then
                 (select count(*) from jsonb_array_elements(my_council -> 'answers') e where (e ->> 'correct')::boolean) end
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
        subj text[] := array(select btrim(jsonb_array_elements_text(coalesce(p_doc -> 'subjects', '[]'))));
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
  if jsonb_array_length(coalesce(p_doc -> 'council', '[]')) > 5 then
    perform public._fail('invalid_challenge', 'A council has at most 5 claims.');
  end if;
  for item in select * from jsonb_array_elements(coalesce(p_doc -> 'council', '[]')) loop
    if char_length(btrim(coalesce(item ->> 'speaker', ''))) not between 2 and 80 or char_length(btrim(coalesce(item ->> 'claim', ''))) not between 10 and 300 then
      perform public._fail('invalid_challenge', 'Each claim needs who says it (up to 80 characters) and the claim itself (10 to 300).');
    end if;
    if jsonb_typeof(item -> 'is_true') is distinct from 'boolean' then
      perform public._fail('invalid_challenge', 'Mark each claim true or false.');
    end if;
    if coalesce(item ->> 'basis', 'knowledge') not in ('knowledge', 'case_file') then
      perform public._fail('invalid_challenge', 'A claim is checked either from knowledge or from the case file.');
    end if;
    if coalesce(item ->> 'basis', 'knowledge') = 'knowledge' and not (btrim(coalesce(item ->> 'subject', '')) = any (subj)) then
      perform public._fail('invalid_challenge', 'Tag each knowledge claim with one of the challenge''s disciplines.');
    end if;
    if char_length(coalesce(item ->> 'explanation', '')) > 700 then
      perform public._fail('invalid_challenge', 'Keep each claim''s explanation under 700 characters.');
    end if;
  end loop;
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
  -- The council: updated in place by position, so answers people have already given stay attached.
  i := 0;
  for item in select * from jsonb_array_elements(coalesce(p_doc -> 'council', '[]')) loop
    i := i + 1;
    insert into public.challenge_claims (challenge_id, position, speaker, claim, is_true, subject, basis, explanation, source)
    values (cid, i, btrim(item ->> 'speaker'), btrim(item ->> 'claim'), (item ->> 'is_true')::boolean,
            case when coalesce(item ->> 'basis', 'knowledge') = 'case_file' then '' else btrim(item ->> 'subject') end,
            coalesce(item ->> 'basis', 'knowledge'), btrim(coalesce(item ->> 'explanation', '')),
            case when jsonb_typeof(item -> 'source') = 'object' and btrim(coalesce(item -> 'source' ->> 'title', '')) <> ''
                 then jsonb_build_object('title', btrim(item -> 'source' ->> 'title'), 'url', coalesce(item -> 'source' ->> 'url', '')) end)
    on conflict (challenge_id, position) do update set speaker = excluded.speaker, claim = excluded.claim, is_true = excluded.is_true,
       subject = excluded.subject, basis = excluded.basis, explanation = excluded.explanation, source = excluded.source;
  end loop;
  delete from public.challenge_claims where challenge_id = cid and position > i;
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
      -- for editors, the council with its answers
      'council', coalesce((select jsonb_agg(jsonb_build_object('position', k.position, 'speaker', k.speaker, 'claim', k.claim,
                    'is_true', k.is_true, 'subject', k.subject, 'basis', k.basis, 'explanation', k.explanation, 'source', k.source)
                    order by k.position) from public.challenge_claims k where k.challenge_id = p_id), '[]'),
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
    if (select count(*) from public.challenge_claims where challenge_id = p_id) < 3
       or not exists (select 1 from public.challenge_claims where challenge_id = p_id and is_true)
       or not exists (select 1 from public.challenge_claims where challenge_id = p_id and not is_true) then
      perform public._fail('needs_council', 'Add a council: 3 to 5 claims from your advisors, at least one true and one false.');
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

-- ---------------------------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.app_today(), public.is_admin(), public.get_today(), public.get_challenge(integer),
  public.challenge_stats(integer), public.council_check(integer, jsonb) to anon, authenticated;
grant execute on function public.my_state(), public.update_profile(text, text),
  public.start_attempt(integer, text), public.get_attempt(integer),
  public.update_attempt(uuid, integer, boolean, text), public.record_call(uuid, text, text),
  public.answer_claim(uuid, integer, integer), public.my_counsel(),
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
