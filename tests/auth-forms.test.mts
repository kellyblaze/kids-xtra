import test from "node:test"
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const src = fileURLToPath(new URL("../src", import.meta.url))

// If a page's scripts fail to load, a form with only onSubmit submits natively.
// The default is GET, which puts passwords and PINs in the address bar and logs.
test("every client-handled form submits by POST if scripts do not run", () => {
  const unsafe = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx"))
    .flatMap((file) =>
      [...readFileSync(join(src, file), "utf8").matchAll(/<form\b[^>]*onSubmit=[^>]*>/g)]
        .filter(([tag]) => !tag.includes('method="post"'))
        .map(() => file),
    )

  assert.deepEqual(unsafe, [])
})
