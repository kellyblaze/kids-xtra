-- Fix RLS gaps found in audit
-- 1. chore_assignments was missing an UPDATE policy, which would silently
--    block any direct reassignment of a chore from one child to another.
-- 2. rejection_reasons had no UPDATE or DELETE, leaving parents unable to
--    correct or remove custom rejection reasons they created.

CREATE POLICY "chore_assignments_update"
  ON chore_assignments
  FOR UPDATE
  USING (family_id = my_family_id())
  WITH CHECK (family_id = my_family_id());

CREATE POLICY "rejection_reasons_update"
  ON rejection_reasons
  FOR UPDATE
  USING (family_id = my_family_id())
  WITH CHECK (family_id = my_family_id());

CREATE POLICY "rejection_reasons_delete"
  ON rejection_reasons
  FOR DELETE
  USING (family_id = my_family_id());
