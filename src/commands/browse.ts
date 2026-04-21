import { User } from "src/lib/db/schema";
import { getPostsForUser } from "src/lib/db/queries/posts";

const DEFAULT_LIMIT = 2;

export async function handlerBrowse(
  cmdName: string,
  user: User,
  ...args: string[]
) {
  let limit = DEFAULT_LIMIT;
  if (args.length > 0) {
    const parsed = parseInt(args[0], 10);
    if (Number.isNaN(parsed) || parsed <= 0) {
      throw new Error(`usage: ${cmdName} [limit]  (limit must be a positive integer)`);
    }
    limit = parsed;
  }

  const posts = await getPostsForUser(user.id, limit);
  if (posts.length === 0) {
    console.log("No posts found. Try following a feed and running `agg` first.");
    return;
  }

  console.log(`Latest ${posts.length} post(s) for ${user.name}:\n`);
  for (const post of posts) {
    const when = post.publishedAt
      ? post.publishedAt.toISOString()
      : "unknown date";
    console.log(`[${when}] ${post.title}  —  ${post.feedName}`);
    console.log(`  ${post.url}`);
    if (post.description) {
      const desc = post.description.replace(/\s+/g, " ").trim();
      const snippet = desc.length > 200 ? `${desc.slice(0, 200)}…` : desc;
      console.log(`  ${snippet}`);
    }
    console.log();
  }
}
