-- Keep the already-applied V16 immutable; add this constraint separately.
ALTER TABLE conversations
    ADD CONSTRAINT ck_conversations_distinct_participants CHECK (student_id <> tutor_id);
