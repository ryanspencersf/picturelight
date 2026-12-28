# Reporting a security problem

Please do not open a public issue. On this repository's page, choose **Security**, then **Report a vulnerability**. Only the maintainers can read it.

Say what someone could do, how, and on which TV and version. Expect a first answer within two weeks: this is a spare-time project. Only the newest version is fixed.

## What is worth knowing

- **Developer Mode is LG's own door.** While it is on, anyone on the home network can look into the apps that were added with it, through port 9998. That is true of every app installed this way. Do not use it on a network you do not trust.
- The setup app keeps the TV's developer key on the Mac, in a folder only that account can open.
- The helper's permission for the TV is kept on the TV.
- If you connect Spotify or Philips Hue, that sign-in is kept on the TV, where port 9998 can reach it.

A fault in the original helper belongs to [Clean Your TV](https://github.com/Razdva122/clean-your-tv-lg-webos). If you are not sure whose it is, tell us.
