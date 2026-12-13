const form = document.getElementById("searchForm");
const input = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");
const clearButton = document.getElementById("clearButton");
const results = document.getElementById("results");
const resultCount = document.getElementById("resultCount");
const loadingState = document.getElementById("loadingState");
const emptyState = document.getElementById("emptyState");
const emptyTitle = document.getElementById("emptyTitle");
const emptyMessage = document.getElementById("emptyMessage");

const initialEmptyState = {
    title: emptyTitle.textContent,
    message: emptyMessage.textContent
};
let activeSearch = 0;

function showEmptyState(title, message) {
    emptyTitle.textContent = title;
    emptyMessage.textContent = message;
    emptyState.hidden = false;
}

function resetEmptyState() {
    emptyTitle.textContent = initialEmptyState.title;
    emptyMessage.textContent = initialEmptyState.message;
}

form.addEventListener("submit", async function (event) {
    event.preventDefault();

    const query = input.value.trim();
    if (!query) {
        input.focus();
        return;
    }

    const searchId = ++activeSearch;
    results.replaceChildren();
    results.setAttribute("aria-busy", "true");
    emptyState.hidden = true;
    loadingState.hidden = false;
    resultCount.textContent = "";
    searchButton.disabled = true;

    const url =
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url&iiurlwidth=400&format=json&origin=*`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Image search failed with status ${response.status}`);
        }

        const data = await response.json();
        if (data.error) {
            throw new Error(data.error.info || "The image search API returned an error.");
        }

        if (searchId !== activeSearch) {
            return;
        }

        const responsePages = data.query?.pages;
        const pages = responsePages && typeof responsePages === "object"
            ? Object.values(responsePages).flatMap((page) => {
                if (!page || typeof page.title !== "string" || !Array.isArray(page.imageinfo)) {
                    return [];
                }

                const imageInfo = page.imageinfo.find((info) =>
                    info && ((typeof info.thumburl === "string" && info.thumburl) ||
                    (typeof info.url === "string" && info.url))
                );

                return imageInfo ? [{ title: page.title.replace(/^File:/, ""), imageInfo }] : [];
            })
            : [];

        if (pages.length === 0) {
            resultCount.textContent = `No results for "${query}"`;
            showEmptyState("No images found", "No results found. Try another search!");
            return;
        }

        const resultLabel = pages.length === 1 ? "result" : "results";
        resultCount.textContent = `Showing ${pages.length} ${resultLabel} for "${query}"`;

        pages.forEach(({ title, imageInfo }, index) => {
            const card = document.createElement("article");
            card.className = "image-card";
            card.style.setProperty("--card-index", index);

            const link = document.createElement("a");
            link.href = imageInfo.descriptionurl || imageInfo.url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.setAttribute("aria-label", `View ${title} on Wikimedia Commons`);

            const image = document.createElement("img");
            const thumbnailUrl = imageInfo.thumburl;
            const originalUrl = imageInfo.url;
            let usingOriginal = !thumbnailUrl || thumbnailUrl === originalUrl;
            image.alt = title;
            image.loading = "lazy";
            image.addEventListener("error", function () {
                if (!usingOriginal && originalUrl) {
                    usingOriginal = true;
                    image.src = originalUrl;
                    return;
                }

                image.hidden = true;
                const unavailable = document.createElement("span");
                unavailable.className = "image-unavailable";
                unavailable.textContent = "Preview unavailable";
                link.appendChild(unavailable);
            });
            image.src = thumbnailUrl || originalUrl;

            const caption = document.createElement("p");
            caption.className = "image-caption";
            caption.textContent = title;

            link.appendChild(image);
            card.append(link, caption);
            results.appendChild(card);
        });

        emptyState.hidden = true;
    } catch (error) {
        if (searchId !== activeSearch) {
            return;
        }

        console.error("Error fetching images:", error);
        resultCount.textContent = "Search failed";
        showEmptyState("Search unavailable", "Something went wrong. Please try again.");
    } finally {
        if (searchId === activeSearch) {
            loadingState.hidden = true;
            results.setAttribute("aria-busy", "false");
            searchButton.disabled = false;
        }
    }
});

clearButton.addEventListener("click", function () {
    activeSearch += 1;
    input.value = "";
    results.replaceChildren();
    results.setAttribute("aria-busy", "false");
    loadingState.hidden = true;
    resultCount.textContent = "Your next discovery awaits";
    resetEmptyState();
    emptyState.hidden = false;
    searchButton.disabled = false;
    input.focus();
});

document.querySelectorAll(".chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
        input.value = chip.dataset.search;
        form.requestSubmit();
    });
});
