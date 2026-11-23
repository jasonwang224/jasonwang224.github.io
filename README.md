# Jason Wang’s homepage

A static personal profile and project portfolio at https://hijasonwang.com/.

- Edit `index.html` for the profile, project descriptions, and links.
- Edit `style.css` for the visual design and responsive layout.
- `site.js` provides a small pointer-responsive artwork interaction and the footer year.
- `assets/emberwild.jpg` is an actual screenshot of Emberwild.
- `assets/curiosity-loop.png` is custom generated artwork for this homepage.

GitHub Pages publishes the `main` branch from `/`. The account website owns the custom domain. The separate `jasonwang224/emberwild` project publishes the game at `/emberwild/`; it must not have a separate custom domain set.

## Add a project

Create another project repository and enable GitHub Pages. Its repository name becomes its path under the account’s domain. Add a project feature to this homepage. Use links like `/project-name/`, and make the project’s asset paths relative to its own directory.

## Local preview

Serve this directory with any static web server. The `/emberwild/` link requires the game to be served under that path or a production deployment.
