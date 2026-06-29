---
name: travel-forecast
title: Travel forecast
description: Summarize the weather to expect over a multi-day trip and what to pack.
arguments:
  - name: location
    description: Destination city or place name.
    required: true
  - name: days
    description: Number of days in the trip (1–16, default 5).
    required: false
---

I am traveling to {{location}} for {{days}} days.

Call `get_weather_forecast` with `location` set to {{location}} and `days` set
to {{days}}, then produce:

1. a one-paragraph weather outlook for the trip,
2. a day-by-day bullet list of the highlights (temperature range, main
   condition, anything notable), and
3. a short packing list grounded in what the forecast actually shows.

If you need to understand the shape of the forecast response, read the resources
`weather://schema/forecast`, `weather://reference/units`, and
`weather://reference/weather-codes`.
