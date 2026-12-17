# Yugioh Time Wizards Search Assistant

Simple web app to quickly search if a card is allowed in a Time Wizards format.

It will work with three formats:
- Goat
- Edison
- HAT

## UI/UX

The app will have a single search box where the user will input the name of a card. 

While the user types, the app will show suggestions that the user can navigate with the arrow keys and select with the enter key.

After the user presses the enter key, the search box clears and gets focused, so the user can quickly and easily start typing the name of the next card.

After the user presses the enter key, the inputed card name is shown below the quick search box. A panel to show card legality is also shown:
- A panel appears for each format if the card exists in that format, i.e., a recent card does not exist in an older format, so that panel won't appear.
- The panel indicates how many copies of the card are allowed, i.e., unlimited, semi-limited, limited, forbidden.

Keep the information minimal. Do not add emoji, extra decorations or unnecessary information.

## Data source

When creating the app, populate the following files:

- A CSV file with the banlist for each format.
- A CSV file with the 300 most popular cards for each format (use sources such as `https://formatlibrary.com` to find lists and which cards do they use). The cards in the CSV must include their original release date, so it can be used to determine format legality.
- Since some cards might not be included on our CSV file, the app will be able to consume from some API (the official db is in `https://www.db.yugioh-card.com` but it might not have a public API).
- The app will have no real db, it will just have the CSVs and the API to fetch cards that are not in the CSVs.

## Deployment

Use Next.js, Typescript and related tools to build the app. Use a Vercel-compatible deployment. Make the app as compact as possible.