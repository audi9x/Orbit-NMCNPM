ALTER TABLE discussion_reactions
  DROP CONSTRAINT discussion_reactions_emoji_check,
  ADD CONSTRAINT discussion_reactions_emoji_check
    CHECK (emoji IN ('👍', '💡', '❤️', '😂', '😮', '👏'));
