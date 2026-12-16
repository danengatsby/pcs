import { expect, test } from "@playwright/test";
import { signupUser } from "./helpers/auth";
import { buildTestEmail, closeTestDb, deleteUserByEmail, query } from "./helpers/testDb";

test.afterAll(closeTestDb);

test("Blogul este public, dar numai conturile personale publică și își pot retrage textele", async ({ page, request, browser, baseURL }) => {
  const author = { email: buildTestEmail("blog"), password: "ParolaFoarteBuna#2026", fullName: "Autor Privat" };
  const reader = { ...author, email: buildTestEmail("cititor"), fullName: "Cont Separat" };
  const article = { title: "Cum facem orașul mai accesibil?", body: "O idee pentru cartier.\n\n<strong>Text simplu</strong>" };
  const comment = { body: "Aș începe cu trotuarele." };
  const guest = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
  try {
    await signupUser(request, author);
    await signupUser(request, reader);
    await page.goto("/");
    const blog = page.locator('#primary-navigation a[href="/news"] + a[href="/blog"]');
    await expect(blog).toHaveText("Blog");
    await blog.click();
    await expect(page.getByRole("heading", { name: "Blog", exact: true })).toBeVisible();
    await expect(page.getByText("Scrie un articol")).toHaveCount(0);
    expect((await request.post("/api/blog", { data: article })).status()).toBe(401);
    expect((await request.get("/api/blog/me/author")).status()).toBe(401);

    await page.getByText("Intră în cont", { exact: true }).click();
    await page.getByLabel("Utilizator").fill(author.email);
    await page.getByLabel("Parolă").fill(author.password);
    await page.getByRole("button", { name: "Autentificare", exact: true }).click();
    await expect(page).toHaveURL(/\/blog$/);
    await page.getByText("Scrie un articol").click();
    await page.getByLabel("Titlul articolului").fill(article.title);
    await page.getByLabel("Textul articolului").fill(article.body);
    await page.getByText("Publică articolul").click();
    await expect(page).toHaveURL(/\/blog\/\d+$/);
    const path = new URL(page.url()).pathname;
    const endpoint = "/api" + path;
    await expect(page.locator("main h1")).toHaveText(article.title);
    await page.getByLabel("Adaugă un comentariu").fill(comment.body);
    await page.getByText("Publică comentariul").click();
    await expect(page.locator(".blog-comment")).toContainText(comment.body);

    expect((await request.post(endpoint + "/comments", { data: comment })).status()).toBe(401);
    expect((await request.delete(endpoint)).status()).toBe(401);
    const result = (await (await request.get(endpoint)).json()).data;
    expect(Object.keys(result.post).sort()).toEqual(["alias", "body", "commentCount", "createdAt", "id", "title"]);
    expect(Object.keys(result.comments.items[0]).sort()).toEqual(["alias", "body", "createdAt", "id"]);
    expect(result.post.alias).toEqual(result.comments.items[0].alias);
    const login = await request.post("/api/auth/signin", { data: { email: reader.email, password: reader.password } });
    const headers = { Authorization: "Bearer " + (await login.json()).data.token };
    expect((await request.delete(endpoint, { headers })).status()).toBe(404);
    expect((await request.delete(endpoint + "/comments/" + result.comments.items[0].id, { headers })).status()).toBe(404);
    expect((await request.post(endpoint + "/comments", { headers, data: { body: "  " } })).status()).toBe(400);
    expect((await request.post("/api/blog", { headers, data: { ...article, authorId: "1" } })).status()).toBe(400);

    await guest.goto("/news");
    await guest.getByRole("button", { name: "Meniu", exact: true }).click();
    await guest.locator('#primary-navigation a[href="/news"] + a[href="/blog"]').click();
    await guest.getByRole("link", { name: article.title }).first().click();
    await expect(guest.locator(".blog-comment")).toContainText(comment.body);
    await expect(guest.locator("main")).not.toContainText(author.fullName);
    await expect(guest.locator("main")).not.toContainText(author.email);
    await expect(guest.locator("main")).toContainText("<strong>Text simplu</strong>");
    await expect(guest.locator("main textarea")).toHaveCount(0);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await guest.getByText("Intră în cont", { exact: true }).click();
    await guest.getByLabel("Utilizator").fill(reader.email);
    await guest.getByLabel("Parolă").fill(reader.password);
    await guest.getByRole("button", { name: "Autentificare", exact: true }).click();
    await expect(guest).toHaveURL(path);
    await guest.getByLabel("Adaugă un comentariu").fill("Și trecerile de pietoni.");
    await guest.getByText("Publică comentariul").click();
    await expect(guest.locator(".blog-comment")).toHaveCount(2);
    await expect(guest.getByText("Șterge comentariul")).toHaveCount(1);
    await expect(guest.getByText("Șterge articolul")).toHaveCount(0);

    page.on("dialog", dialog => dialog.accept());
    await page.getByText("Șterge comentariul").click();
    await expect(page.locator(".blog-comment")).toHaveText([/Și trecerile de pietoni/]);
    await page.getByText("Șterge articolul").click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.getByText(article.title)).toHaveCount(0);
    expect((await request.get(endpoint)).status()).toBe(404);
  } finally {
    await guest.close();
    await deleteUserByEmail(reader.email);
    await deleteUserByEmail(author.email);
  }
});

test("Paginarea păstrează ordinea articolelor și a comentariilor fără duplicate", async ({ request }) => {
  const author = { email: buildTestEmail("blog-pages"), password: "ParolaFoarteBuna#2026", fullName: "Autor Test" };
  try {
    await signupUser(request, author);
    const user = await query("INSERT INTO blog_authors (user_id) SELECT id FROM users WHERE email = $1 RETURNING user_id", [author.email]);
    const userId = user.rows[0].user_id;
    const posts = await query(
      "INSERT INTO blog_posts (author_id, title, body) SELECT $1, 'Titlu ' || n, repeat('a', 241) FROM generate_series(1, 13) n RETURNING id",
      [userId],
    );
    const first = (await (await request.get("/api/blog")).json()).data;
    expect(first.items).toHaveLength(12);
    expect(first.items[0].excerpt).toHaveLength(240);
    expect(first.items[0].truncated).toBe(true);
    const second = (await (await request.get("/api/blog?before=" + first.next)).json()).data;
    expect(second.items[0].id).toBe(posts.rows[0].id);
    const id = posts.rows[12].id;
    await query("INSERT INTO blog_comments (author_id, post_id, body) SELECT $1, $2, 'Text ' || n FROM generate_series(1, 13) n", [userId, id]);
    const detail = (await (await request.get("/api/blog/" + id)).json()).data;
    expect(detail.post.commentCount).toBe(13);
    expect(detail.comments.items).toHaveLength(12);
    const next = (await (await request.get("/api/blog/" + id + "?before=" + detail.comments.next)).json()).data;
    expect(next.comments.items).toHaveLength(1);
    expect(next.comments.items[0].body).toBe("Text 1");
    expect(next.comments.next).toBeNull();
    expect((await request.get("/api/blog?before=0")).status()).toBe(400);
  } finally {
    await deleteUserByEmail(author.email);
  }
});
