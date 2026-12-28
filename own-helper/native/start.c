/* Entry point webOS runs. Allows one controller, detaches it, and exits.
 * The lock is a kernel lock: it survives exec and vanishes when the holder dies. */
#include <fcntl.h>
#include <stdlib.h>
#include <sys/file.h>
#include <unistd.h>
#define ROOT "/media/developer/apps/usr/palm/applications/com.local.galleryhelper"

int main(int argc, char **argv) {
  int lock = open(ROOT "/state/controller.lock", O_RDWR | O_CREAT, 0600);
  if (lock < 0) return 1;
  if (flock(lock, LOCK_EX | LOCK_NB) < 0) return 0; /* already running */
  pid_t child = fork();
  if (child < 0) return 1;
  if (child > 0) return 0;
  setsid();
  int null = open("/dev/null", O_RDWR);
  if (null >= 0) { dup2(null, 0); dup2(null, 1); dup2(null, 2); if (null > 2) close(null); }
  setenv("NODE_PATH", "/usr/lib/nodejs:/usr/lib/node_modules", 1);
  execl("/usr/bin/node", "node", ROOT "/main.js", argc > 1 ? argv[1] : "{}", (char *)0);
  _exit(2);
}
