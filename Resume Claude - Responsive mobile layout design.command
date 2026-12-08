#!/bin/zsh -l
# Reopens the Claude Code conversation "Responsive mobile layout design" (session 7943bb01-9ca4-443f-963c-4e4b4bb49f1f).
cd '/Users/ye/Documents/Portfolio' || exit 1
CLAUDE=$(command -v claude || echo '/Users/ye/.local/bin/claude')
exec "$CLAUDE" --resume 7943bb01-9ca4-443f-963c-4e4b4bb49f1f
