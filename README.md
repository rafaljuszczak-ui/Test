# Agadir & Marrakech Flights

A one-page flight planner for 2 adults:

- **Out:** Basel (BSL) or Zurich (ZRH) → Agadir (AGA) on 26 Dec 2026
- **Back:** Marrakech (RAK) → Basel or Zurich, 1–14 Jan 2027

Open `index.html` in a browser. Pick one flight in each column to see the trip total, filter by home airport, return week or Star Alliance, and use the links to book each leg.

Fares come from a Kiwi.com search on 18 Dec 2026, are totals for both travellers in CHF, and include one cabin bag each. Check the live price on the booking page before buying.

---

# Screen-sharing app (full source)

`screen-app/` holds the real build of the live screen-sharing app (working name "Appname", set in `screen-app/apps/mobile/brand.json`): the Expo React Native app, the Supabase database and server functions, the privacy relay service and docs. Start with `screen-app/README.md` for setup, accounts and the launch checklist, and `screen-app/CLAUDE.md` for how the code is organised.
