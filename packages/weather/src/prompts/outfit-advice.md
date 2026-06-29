---
name: outfit-advice
title: Outfit recommendation
description: Recommend what to wear today based on current conditions and the day's forecast.
arguments:
  - name: location
    description: City or place name.
    required: true
---

I am in {{location}}. Recommend what I should wear today.

Call both `get_current_weather` and `get_weather_forecast` (with `days=1`) to
ground your advice, then give a concise recommendation that covers:

- layers (top, mid, outer),
- rain protection if precipitation is likely,
- footwear if conditions warrant it.

If you need to understand the shape of the tool responses, read the resources
`weather://schema/current-weather`, `weather://schema/forecast`,
`weather://reference/units`, and `weather://reference/weather-codes`.
