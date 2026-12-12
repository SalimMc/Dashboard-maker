# Getting started

You get your own dashboard by creating a small repository from the
[Dashboard-starter](https://github.com/SalimMc/Dashboard-starter) template. That repository only holds two
workflow files and, once configured, your configuration (`dashboard-configs/`). All the code comes from this engine, so
your dashboard receives every improvement automatically.

## 1. Create your repository

1. Open [Dashboard-starter](https://github.com/SalimMc/Dashboard-starter) and click **Use this template →
   Create a new repository**.
2. Give it any name (for example `my-dashboard`) and keep it **Public** (GitHub Pages is free for public
   repositories, and Actions minutes are free there too).

## 2. Turn on GitHub Pages

In your new repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

This is the only setting GitHub does not let a workflow change by itself.

## 3. Run the first build

Open the **Actions** tab, pick **Build dashboard** and click **Run workflow**. After about a minute the run
shows the address of your site (`https://<you>.github.io/<repository>/`). Because there is no configuration
yet, the site shows the **setup page**.

## 4. Configure it on the setup page

1. Paste the link of a public repository (`https://github.com/owner/name`), of a profile or organization
   (`https://github.com/name`), or several repository links separated by spaces (up to 10 here), and click
   **Analyze**. The page reads them with the public GitHub API and detects what kind of project each one is.
   For a profile or organization, choose what to show:
   - its **profile** (repositories, languages, contributions);
   - **all its repositories** together: untick the ones to leave out, new ones join by themselves;
   - **only the repositories you pick**, 10 at most. For a person, those with their most recent commits come
     first, even when an organization hosts them, and the first 5 are ticked.
2. Check the project type and the sections. The sections that fit the project are ticked; the others are
   listed below in case you want them anyway. With several repositories, each one also gets its own tabs
   (Screens, Routes…): **Choose its sections** shows them and lets you change them.
3. Click **Create the file on GitHub**. GitHub opens its editor with the configuration filled in (a new file of
   `dashboard-configs/`):
   scroll down and click **Commit changes**.

The commit starts a new build. Two to five minutes later, reload your site: the dashboard is there.

## 5. Keep it fresh

The starter includes a **Refresh dashboard** workflow that rebuilds every two hours. It starts on the first
push; you can also start it by hand from the Actions tab. See [workflows.md](workflows.md#refresh-loop).

## Changing the configuration later

Click **Reconfigure** at the top right of your dashboard. The setup page opens with your current configuration
already analyzed and every choice as you left it: tick or untick sections and repositories, add repository links
and click **Analyze** again, change the title… Then click **Save the changes on GitHub** and **Commit changes**:
GitHub opens with the new file already filled in, there is nothing to copy. The next build uses it.

You can also edit the file directly on GitHub (see [where the build finds it](configuration.md#where-the-build-finds-it)).
Every key is described in [configuration.md](configuration.md).

## Troubleshooting

| Symptom | Fix |
|---|---|
| The deploy job fails with "Get Pages site failed" | Pages is not enabled, see step 2. |
| The run fails with "workflow was not found" or a permission error | The repository must be public, and **Settings → Actions → General → Workflow permissions** must allow reading. |
| The run ends at once with "startup failure" | The workflow asks GitHub for more rights than `dashboard.yml` grants. Compare its `permissions` with [the ones listed here](workflows.md#permissions). |
| The setup page says GitHub limits anonymous requests | The browser can make 60 GitHub API calls per hour. Wait, or write the config by hand from [the examples](../examples). |
| The dashboard shows a red "could not be built" card | Read the message: a wrong repository name, a private repository, or a repository over the size limit (`limits.repoSizeMb`). The same message is shown as an annotation on the workflow run. |
