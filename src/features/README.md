# features

One folder per tab: `new-table`, `new-records`, `new-columns`, `forecast`, `settings`.

A feature reads data through `../dataverse`, calculates through `../engine` and renders with `../components`. Features do not import from each other; anything shared moves to `components` or `engine`.
