const SUPABASE_URL =
"https://ltajlxkvsowrzdjnnvzt.supabase.co";

const SUPABASE_KEY =
"sb_publishable_-XaVML2xfH619BDL7ADaaw_pcPP-wrq";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const $ = id => document.getElementById(id);

let currentPath = "";
let displayedItems = [];
let busy = false;

function status(message) {
    $("status").textContent = message;
}

function cleanName(name) {
    return name.trim().replace(/[\/\\]/g, "_");
}

function formatSize(bytes) {
    if (bytes < 1024) return bytes + " B";

    if (bytes < 1048576) {
        return (bytes / 1024).toFixed(1) + " KB";
    }

    if (bytes < 1073741824) {
        return (bytes / 1048576).toFixed(2) + " MB";
    }

    return (bytes / 1073741824).toFixed(2) + " GB";
}

async function showSession(session) {
    $("loginSection").hidden = !!session;
    $("vaultSection").hidden = !session;

    if (session) {
        $("userEmail").textContent =
            "Signed in as: " + session.user.email;

        await loadFiles();
    } else {
        displayedItems = [];
        $("fileList").replaceChildren();
    }
}

// LOGIN
$("loginForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("loginBtn");
    button.disabled = true;

    try {
        const { data, error } =
            await db.auth.signInWithPassword({
                email: $("email").value,
                password: $("password").value
            });

        if (error) throw error;

        $("password").value = "";
        status("Login successful.");
        await showSession(data.session);

    } catch (error) {
        status("Login failed: " + error.message);
    } finally {
        button.disabled = false;
    }
});

// LOGOUT
$("logoutBtn").addEventListener("click", async () => {
    const { error } = await db.auth.signOut();

    if (error) {
        status(error.message);
        return;
    }

    currentPath = "";
    status("Logged out.");
    await showSession(null);
});

// UPLOAD MULTIPLE FILES
async function uploadFiles() {
    const files = Array.from($("fileInput").files);

    if (!files.length) {
        status("Select files first.");
        return;
    }

    $("uploadBtn").disabled = true;

    let uploaded = 0;

    try {
        for (const file of files) {
            status(
                `Uploading ${uploaded + 1} of ${files.length}...`
            );

            const name =
                crypto.randomUUID() + "_" + cleanName(file.name);

            const path = currentPath + name;

            const { error } = await db.storage
                .from("files")
                .upload(path, file);

            if (error) throw error;

            uploaded++;
        }

        $("fileInput").value = "";
        status(`${uploaded} file(s) uploaded successfully.`);

    } catch (error) {
        status(
            `${uploaded} uploaded. Upload failed: ${error.message}`
        );
    } finally {
        $("uploadBtn").disabled = false;
        await loadFiles();
    }
}

// CREATE FOLDER
async function createFolder() {
    const name = cleanName($("folderName").value);

    if (!name || name === "." || name === "..") {
        status("Enter a valid folder name.");
        return;
    }

    try {
        const path = currentPath + name + "/.keep";

        const { error } = await db.storage
            .from("files")
            .upload(
                path,
                new Blob(["Folder marker"], {
                    type: "text/plain"
                })
            );

        if (error) throw error;

        $("folderName").value = "";
        status("Folder created.");
        await loadFiles();

    } catch (error) {
        status("Folder error: " + error.message);
    }
}

// LOAD FILES AND FOLDERS
async function loadFiles() {
    $("fileList").textContent = "Loading...";

    try {
        const all = [];
        let offset = 0;

        while (true) {
            const { data, error } = await db.storage
                .from("files")
                .list(currentPath, {
                    limit: 100,
                    offset,
                    sortBy: {
                        column: "name",
                        order: "asc"
                    }
                });

            if (error) throw error;

            all.push(...data);

            if (data.length < 100) break;
            offset += 100;
        }

        displayedItems = all.filter(
            item => item.name !== ".keep"
        );

        $("currentFolder").textContent =
            currentPath || "My Files";

        $("backBtn").disabled = !currentPath;

        renderFiles();
        await updateStats();

    } catch (error) {
        $("fileList").textContent =
            "Could not load files: " + error.message;
    }
}

// SEARCH AND DISPLAY
function renderFiles() {
    const query = $("searchInput").value.toLowerCase();
    const container = $("fileList");

    container.replaceChildren();

    const filtered = displayedItems.filter(
        item => item.name.toLowerCase().includes(query)
    );

    if (!filtered.length) {
        container.textContent = "No matching files or folders.";
        return;
    }

    filtered.forEach(item => {
        const isFolder = item.id == null;

        const row = document.createElement("div");
        row.className = "file";

        const info = document.createElement("span");
        info.textContent =
            (isFolder ? "📁 " : "📄 ") +
            item.name +
            (isFolder ? "" :
                " (" + formatSize(item.metadata?.size || 0) + ")");

        const actions = document.createElement("span");

        const open = document.createElement("button");

        open.type = "button";
        open.textContent = isFolder ? "Open" : "Download";

        open.addEventListener("click", () => {
            if (isFolder) {
                currentPath += item.name + "/";
                $("searchInput").value = "";
                loadFiles();
            } else {
                downloadFile(currentPath + item.name, item.name);
            }
        });

        actions.appendChild(open);

        if (!isFolder) {
            const del = document.createElement("button");

            del.type = "button";
            del.textContent = "Delete";
            del.style.background = "#c62828";
            del.style.marginLeft = "8px";

            del.addEventListener("click", () => {
                deleteFile(currentPath + item.name);
            });

            actions.appendChild(del);
        }

        row.append(info, actions);
        container.appendChild(row);
    });
}

// DOWNLOAD
async function downloadFile(path, name) {
    try {
        status("Preparing download...");

        const { data, error } = await db.storage
            .from("files")
            .download(path);

        if (error) throw error;

        const url = URL.createObjectURL(data);
        const link = document.createElement("a");

        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 60000);

        status("Download started.");

    } catch (error) {
        status("Download failed: " + error.message);
    }
}

// DELETE
async function deleteFile(path) {
    if (!confirm("Permanently delete this file?")) return;

    try {
        const { error } = await db.storage
            .from("files")
            .remove([path]);

        if (error) throw error;

        status("File deleted.");
        await loadFiles();

    } catch (error) {
        status("Delete failed: " + error.message);
    }
}

// STORAGE DASHBOARD
async function updateStats() {
    try {
        let count = 0;
        let total = 0;

        // Recursively count files, including subfolders.
        async function scan(path, depth = 0) {
            if (depth > 20) {
                throw new Error("Folder nesting limit reached.");
            }

            let offset = 0;

            while (true) {
                const { data, error } = await db.storage
                    .from("files")
                    .list(path, {
                        limit: 100,
                        offset
                    });

                if (error) throw error;

                for (const item of data) {
                    if (item.id == null) {
                        await scan(
                            path + item.name + "/",
                            depth + 1
                        );
                    } else if (item.name !== ".keep") {
                        count++;
                        total += Number(item.metadata?.size || 0);
                    }
                }

                if (data.length < 100) break;
                offset += 100;
            }
        }

        await scan("");

        $("storageStats").textContent =
            `${count} files | ${formatSize(total)} stored`;

    } catch (error) {
        $("storageStats").textContent =
            "Storage information unavailable: " + error.message;
    }
}

// BUTTON EVENTS
$("uploadBtn").addEventListener("click", uploadFiles);

$("createFolderBtn").addEventListener(
    "click",
    createFolder
);

$("refreshBtn").addEventListener("click", loadFiles);

$("searchInput").addEventListener("input", renderFiles);

$("backBtn").addEventListener("click", () => {
    const parts = currentPath.replace(/\/$/, "").split("/");
    parts.pop();

    currentPath = parts.length
        ? parts.join("/") + "/"
        : "";

    $("searchInput").value = "";
    loadFiles();
});

// START
(async () => {
    const { data, error } = await db.auth.getSession();

    if (error) {
        status(error.message);
        return;
    }

    await showSession(data.session);
})();
