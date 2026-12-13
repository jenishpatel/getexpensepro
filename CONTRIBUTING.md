# Contributing to GetExpensePro

Thank you for considering contributing to **GetExpensePro**! All improvements, bug reports, accessibility fixes, and localization enhancements are welcome.

## Ways to Contribute

- **Report Bugs:** Open an issue with reproduction steps, expected vs. actual behavior, and your browser/OS.
- **Suggest Features:** Share the workflow problem you are solving and how it fits local-first personal finance.
- **Submit Pull Requests:** Keep changes focused, preserve existing tests, and verify everything passes locally before opening a PR.

## Pull Request Workflow

```bash
# 1. Fork and clone the repository
git clone https://github.com/jenishpatel/getexpensepro.git
cd getexpensepro

# 2. Install dependencies
npm install

# 3. Create a feature branch
git checkout -b feat/your-improvement

# 4. Run full verification before committing
npm run typecheck
npm test
npm run build

# 5. Commit and push
git commit -m "feat: describe your change cleanly"
git push origin feat/your-improvement
```
