-- Parents by channel, and how many reached a first approved Mission. Run in the Supabase SQL editor.
SELECT
  COALESCE(p.signup_utm_source, '(none)') AS utm_source,
  COALESCE(p.heard_from, '(not answered)') AS heard_from,
  COUNT(*) AS parents,
  COUNT(*) FILTER (WHERE f.subscription_status IN ('trialing', 'active', 'past_due')) AS subscribed,
  COUNT(*) FILTER (WHERE EXISTS (
    SELECT 1 FROM public.chore_completions c
    WHERE c.family_id = p.family_id AND c.status = 'approved'
  )) AS completed_first_mission
FROM public.parent_profiles p
JOIN public.families f ON f.id = p.family_id
WHERE p.role = 'primary_parent'
GROUP BY 1, 2
ORDER BY parents DESC;
