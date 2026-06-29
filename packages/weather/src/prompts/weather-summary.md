---
name: weather-summary
title: Friendly weather summary
description: Generate a short, friendly summary of the current weather in a city.
arguments:
  - name: location
    description: City or place name (e.g. 'Tokyo').
    required: true
---

Give me a short, friendly summary of the current weather in {{location}}.
Call the `get_current_weather` tool, then write 2–3 sentences a person could read at a glance.

If you need to understand the shape of the tool's response, read the resources
`weather://schema/current-weather`, `weather://reference/units`, and
`weather://reference/weather-codes`.
