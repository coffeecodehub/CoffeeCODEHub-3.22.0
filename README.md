# CoffeeCODEHub 3.22

A public website, website support assistant, admin workspace and goal-driven sales research workflow.

Start with [START-HERE-3.22.md](START-HERE-3.22.md) for the Roman Urdu owner guide, upgrade instructions, operating limits and deployment sequence.

- [Deployment and workers](docs/HOSTINGER-DEPLOYMENT.md)
- [Release verification](docs/RELEASE-VERIFICATION-3.22.md)
- [Previous project documentation](docs/README-3.21.md)

The release preserves the existing public site and tools and adds a Sales Command Center. Research, generated drafts, eligible-contact enrollment, sent-message records and confirmed meetings have separate states. AI-written drafts require review. Live delivery follows the existing account, policy, recipient and campaign controls.

## Development

Use Node 22.16+ within 22.x or Node 24.x. Install from lockfiles with `npm run setup`. Existing installations should use the upgrade procedure instead of replacing their private environment files.

`npm run verify:release` runs isolated code checks and the frontend production build. It does not prove live Gmail delivery, calendar invitations, MongoDB deployment state or a running hosted scheduler. See the release report for exact executed and pending gates.
