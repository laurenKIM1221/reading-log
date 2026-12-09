function stripTags(str) {
  return String(str || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function getKyoboCover(isbn) {
  const clean = String(isbn || "").replace(/[-\s]/g, "");
  if (!/^\d{13}$/.test(clean)) return "";
  const url = `https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/${clean}.jpg`;
  try {
    const resp = await fetch(url, {
      method: "HEAD",
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    const ct = resp.headers.get("content-type") || "";
    if (resp.ok && ct.startsWith("image/")) return url;
  } catch (_) {}
  return "";
}

async function searchNlk(query) {
  const certKey = (process.env.NLK_API_KEY || "").trim();
  if (!certKey) return [];
  const clean = query.replace(/[-\s]/g, "");
  const isIsbn = /^\d{10,13}$/.test(clean);
  const param = isIsbn
    ? `isbn=${encodeURIComponent(clean)}`
    : `title=${encodeURIComponent(query)}`;

  const url = `https://www.nl.go.kr/seoji/SearchApi.do?cert_key=${encodeURIComponent(certKey)}&result_style=json&page_no=1&page_size=6&${param}`;
  const resp = await fetch(url);
  if (!resp.ok) return [];
  const data = await resp.json();
  const docs = Array.isArray(data.docs) ? data.docs : [];
  const books = docs
    .map((doc) => ({
      isbn: String(doc.EA_ISBN || (isIsbn ? clean : "")).split(/\s+/)[0],
      title: stripTags(doc.TITLE || ""),
      author: stripTags(doc.AUTHOR || ""),
      publisher: stripTags(doc.PUBLISHER || ""),
      cover_url: doc.TITLE_URL || ""
    }))
    .filter((b) => b.title);

  await Promise.all(
    books.map(async (b) => {
      if (!b.cover_url && b.isbn) {
        b.cover_url = await getKyoboCover(b.isbn);
      }
    })
  );
  return books;
}

async function searchAladin(query) {
  const url = `https://www.aladin.co.kr/search/wsearchresult.aspx?SearchTarget=Book&SearchWord=${encodeURIComponent(query)}`;
  try {
    const resp = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15"
      }
    });
    if (!resp.ok) return [];
    const html = await resp.text();
    const blocks = html.split('<div class="ss_book_box"').slice(1, 7);
    const results = [];

    for (const block of blocks) {
      const titleMatch = block.match(/class="bo3"[^>]*>([\s\S]*?)<\/a>/);
      const title = titleMatch ? stripTags(titleMatch[1]) : "";
      if (!title) continue;

      const coverMatch = block.match(/<img[^>]+src="([^"]*image\.aladin\.co\.kr\/product\/[^"]+)"/);
      let cover_url = coverMatch ? coverMatch[1].replace("cover200", "cover500") : "";
      if (cover_url.startsWith("//")) cover_url = "https:" + cover_url;

      const liMatch = block.match(/<li[^>]*>\s*<a[^>]+AuthorSearch[\s\S]*?<\/li>/);
      let author = "";
      let publisher = "";
      if (liMatch) {
        const parts = stripTags(liMatch[0]).split("|").map((s) => s.trim()).filter(Boolean);
        author = parts[0] || "";
        publisher = parts[1] || "";
      }

      const isbnMatch = block.match(/ISBN=(\d{10,13})/i) || block.match(/97[89]\d{10}/);
      const isbn = isbnMatch ? (isbnMatch[1] || isbnMatch[0]) : (/^\d{10,13}$/.test(query) ? query : "");

      results.push({ isbn, title, author, publisher, cover_url });
    }
    return results;
  } catch (_) {
    return [];
  }
}

async function searchGoogleBooks(query) {
  const clean = query.replace(/[-\s]/g, "");
  const isIsbn = /^\d{10,13}$/.test(clean);
  const q = isIsbn ? `isbn:${clean}` : query;
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=6`;
  try {
    const resp = await fetch(url);
    if (!resp.ok) return [];
    const data = await resp.json();
    return (data.items || [])
      .map((item) => {
        const info = item.volumeInfo || {};
        const ids = info.industryIdentifiers || [];
        const isbn13 = ids.find((i) => i.type === "ISBN_13")?.identifier;
        const isbn10 = ids.find((i) => i.type === "ISBN_10")?.identifier;
        const thumb = (info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || "").replace(/^http:/, "https:");
        return {
          isbn: isbn13 || isbn10 || "",
          title: info.title || "",
          author: (info.authors || []).join(", "),
          publisher: info.publisher || "",
          cover_url: thumb
        };
      })
      .filter((b) => b.title);
  } catch (_) {
    return [];
  }
}

exports.handler = async function (event) {
  const q = String((event.queryStringParameters && event.queryStringParameters.q) || "").trim();
  if (!q) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "검색어를 입력해 주세요." })
    };
  }
  try {
    let books = await searchNlk(q);
    if (!books.length) {
      books = await searchAladin(q);
    }
    if (!books.length) {
      books = await searchGoogleBooks(q);
    }
    for (const b of books) {
      if (!b.cover_url && b.isbn) {
        b.cover_url = await getKyoboCover(b.isbn);
      }
    }
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ books })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "도서 정보를 불러오지 못했어요.", books: [] })
    };
  }
};
