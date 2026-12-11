# SignalPath Privacy Policy

Effective date: 12 December 2026

SignalPath is operated by Michael Inso. This policy explains what data SignalPath accesses when it is installed on an Atlassian Cloud site, why it accesses that data, and how that data is handled.

## Data SignalPath accesses

SignalPath runs on Atlassian Forge and accesses Atlassian data as the signed-in user, subject to that user's existing Atlassian permissions. Depending on the features you use, this may include:

- Jira project and issue data, such as issue keys, summaries, status, assignees, priorities, due dates, labels, issue types, workflow transitions, and directly linked issues.
- Confluence page data related to the Jira project, such as page titles, spaces, versions, and links.
- Basic information about the signed-in Atlassian user, such as account ID and display name, used to identify the current user and support self-assignment when you approve it.

SignalPath uses this data to show project delivery visibility, highlight potential delivery risks, prepare evidence-based triage through its Rovo agent, and carry out Jira actions that you explicitly approve.

## Actions that change Jira data

SignalPath does not change Jira data automatically. Posting a Jira comment, applying a workflow transition, or assigning an issue to you only happens after you explicitly approve that exact action in SignalPath's review flow.

## Storage and retention

SignalPath does not operate its own database and does not store copies of your Jira or Confluence content. Data is retrieved from Atlassian when you use the app and remains in your Atlassian site, subject to your organisation's Atlassian settings and Atlassian's own policies.

If you export a CSV or project brief from SignalPath, that file is generated for you to download and is then under your control.

The demo workspace uses fictional sample records and does not use your Atlassian data.

## Sharing of data

SignalPath does not sell personal data. Data accessed by the app is processed through Atlassian Forge and the Atlassian products you use, such as Jira, Confluence, and Rovo, in order to provide the app's features.

If you use a standalone web preview of SignalPath hosted outside Atlassian, that preview may use Vercel Analytics to collect aggregated usage information. See Vercel's privacy documentation for details of that processing.

## Security

SignalPath requests only the Atlassian permissions declared in its Forge manifest:

- `read:jira-work`
- `write:jira-work`
- `read:jira-user`
- `read:confluence-content.all`

Access to Jira and Confluence records remains subject to the signed-in user's Atlassian permissions.

## Your choices

A site administrator can uninstall SignalPath from an Atlassian site at any time. Uninstalling the app stops it from accessing that site's data. Data already in Jira or Confluence, including comments or transitions you approved through SignalPath, remains in Atlassian under your organisation's control.

## Contact

For privacy questions or support, contact Michael Inso through the SignalPath GitHub repository:

https://github.com/MiChaelinzo/SignalPath-9e/issues

## Changes to this policy

This policy may be updated as SignalPath changes. The current version will be published at this location, with the effective date shown above.
