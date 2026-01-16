I'd like to replace the French Revolution dataset we're currently using with broader historical periods over a much longer timeline. To help with organic discovery, we need some scripts and small skills to help Claude generate accurate historical periods based on Wikipedia instead of LLM memory.


- [] Wikipedia fetcher script, related skill. Include knowledge of century/millenium wikipedia articles
    - Not sure where to draw the line between this skill and Claude's native website fetching skill, but I do want deterministic checking that the articles in the CSV are real.
- [] Related: Script to iterate CSV and check all wikipedia links, with wait times to reduce load
- [] Mine wikipedia for big historical periods across the world for the last 5000 years
- [] Add them to a CSV based on the french revolution scripts, but with a list of tags based on continent/country
