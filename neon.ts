import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Declare your Neon services here
  auth: false,
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default (production) branch: no overrides, uses project defaults
      return {};
    }
    if (branch.exists) {
      // Existing branches are left untouched
      return {};
    }
    // Ephemeral branches (previews, experiments) clean themselves up after
    // 7 days. Persistent environments such as `dev` get NO ttl so they never
    // expire unexpectedly.
    if (branch.name.startsWith("preview-") || branch.name.startsWith("ephemeral-")) {
      return { ttl: "7d" };
    }
    return {};
  },
});
