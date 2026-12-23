# Turning on the MailMind generator

The site works today: owners can fill it in, and it downloads their brief. To make it generate campaigns by itself, three things need to be set up. Each one involves an account, a password or a secret key, so a person has to do them.

## 1. Anthropic API key (this is what costs money)
1. Create an account at https://console.anthropic.com and add prepaid credits.
2. Set a monthly spend limit, for example 25 dollars.
3. Create an API key. Keep it secret. Never put it in this repository.

Rough cost: about 40 cents for a full campaign on Sonnet, more with redos.

## 2. Cloudflare Worker (free plan is enough for a pilot)
1. Create a free account at https://dash.cloudflare.com.
2. Create a Worker and paste in the code from worker/worker.js.
3. In the Worker settings, add three secrets:
   - ANTHROPIC_API_KEY: the key from step 1
   - ACCESS_CODE: an invite code you make up and give to business owners
   - TEAM_CODE: a different, long code only the MailMind team knows. It opens every customer's account, so never give it to a customer. Changing it signs the team out everywhere.
   - LEAD_HOOK_URL (optional): the address of an automation that emails the business each time someone sends the landing page form. Without it, replies still show in My account and on the results page.
4. Copy the Worker address. It looks like https://mailmind.YOURNAME.workers.dev

## 3. Connect the site
In index.html, find the line that starts with: var API_URL = ""
Put the Worker address between the quotes and save.

## Good to know
- Only people with the invite code can generate, so strangers can't spend your credits.
- Photos never leave the owner's browser. The logo and the form answers are sent to Claude.
- Every design is a draft. Review it before it prints or sends.
