// =====================================
// MY PRIVATE FILE VAULT
// Supabase Configuration
// =====================================

const SUPABASE_URL =
    "https://ltajlxkvsowrzdjnnvzt.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_-XaVML2xfH619BDL7ADaaw_pcPP-wrq";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const $ = id => document.getElementById(id);

const BUCKET = "files";

let currentPath = "";
let displayedItems = [];
let currentSession = null;

// =====================================
// STATUS MESSAGES
// =====================================

function status(message) {
    $("status").textContent = message;
}

// =====================================
// UTILITIES
// =====================================

function cleanName(name) {
    return name.trim().replace(/[\/\\]/g, "_");
}

function formatSize(bytes) {
    bytes = Number(bytes) || 0;

    if (bytes < 1024) {
        return bytes + " B";
    }

    if (bytes < 1048576) {
        return (bytes / 1024).toFixed(1) + " KB";
    }

    if (bytes < 1073741824) {
        return (bytes / 1048576).toFixed(2) + " MB";
    }

    return (bytes / 1073741824).toFixed(2) + " GB";
}

function originalName(name) {
    return name.replace(
        /^[0-9a-f]{8}-[0-9a-f-]{28,}_/i,
        ""
    );
}

// =====================================
// LOGIN / SESSION
// =====================================

async function showSession(session) {
    currentSession = session;

    if (!session) {
        $("loginSection").hidden = false;
        $("vaultSection").hidden = true;

        displayedItems = [];
        $("fileList").replaceChildren();
        $("storageStats").textContent = "";

        return;
    }

    $("loginSection").hidden = true;
    $("vaultSection").hidden = false;

    $("userEmail").textContent =
        "Signed in as: " + session.user.email;

    await loadFiles();
}

// =====================================
// LOGIN
// =====================================

$("loginForm").addEventListener(
    "submit",
    async event => {
        event.preventDefault();

        const button = $("loginBtn");
        button.disabled = true;

        status("Signing in...");

        try {
            const { data, error } =
                await db.auth.signInWithPassword({
                    email: $("email").value.trim(),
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
    }
);

// =====================================
// LOGOUT
// =====================================

$("logoutBtn").addEventListener(
    "click",
    async () => {
        const { error } = await db.auth.signOut();

        if (error) {
            status("Logout failed: " + error.message);
            return;
        }

        currentPath = "";
        $("searchInput").value = "";

        await showSession(null);

        status("Logged out successfully.");
    }
);

// =====================================
// UPLOAD MULTIPLE FILES
// =====================================

async function uploadFiles() {
    const files = Array.from($("fileInput").files);

    if (!files.length) {
        status("Please select files first.");
        return;
    }

    const button = $("uploadBtn");
    button.disabled = true;

    let uploaded = 0;

    try {
        for (const file of files) {
            status(
                `Uploading ${uploaded + 1} of ${files.length}: ${file.name}`
            );

            const filename =
                crypto.randomUUID() + "_" + cleanName(file.name);

            const path = currentPath + filename;

            const { error } = await db.storage
                .from(BUCKET)
                .upload(path, file);

            if (error) throw error;

            uploaded++;
        }

        $("fileInput").value = "";

        status(
            `${uploaded} file(s) uploaded successfully.`
        );

    } catch (error) {
        status(
            `${uploaded} uploaded. Error: ${error.message}`
        );
    } finally {
        button.disabled = false;
        await loadFiles();
    }
}

// =====================================
// CREATE FOLDER
// =====================================

async function createFolder() {
    const name = cleanName($("folderName").value);

    if (!name || name === "." || name === "..") {
        status("Please enter a valid folder name.");
        return;
    }

    const button = $("createFolderBtn");
    button.disabled = true;

    try {
        const path = currentPath + name + "/.keep";

        const { error } = await db.storage
            .from(BUCKET)
            .upload(
                path,
                new Blob(["Folder marker"], {
                    type: "text/plain"
                })
            );

        if (error) throw error;

        $("folderName").value = "";

        status("Folder created: " + name);

        await loadFiles();

    } catch (error) {
        status("Folder creation failed: " + error.message);
    } finally {
        button.disabled = false;
    }
}

// =====================================
// LOAD FILES AND FOLDERS
// =====================================

async function listAll(path) {
    const results = [];
    let offset = 0;

    while (true) {
        const { data, error } = await db.storage
            .from(BUCKET)
            .list(path, {
                limit: 100,
                offset,
                sortBy: {
                    column: "name",
                    order: "asc"
                }
            });

        if (error) throw error;

        results.push(...(data || []));

        if (!data || data.length < 100) break;

        offset += 100;
    }

    return results;
}

async function loadFiles() {
    if (!currentSession) return;

    const path = currentPath;

    $("fileList").textContent = "Loading files...";

    try {
        const all = await listAll(path);

        if (path !== currentPath) return;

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

// =====================================
// SEARCH AND DISPLAY
// =====================================

function renderFiles() {
    const query =
        $("searchInput").value.trim().toLowerCase();

    const container = $("fileList");

    container.replaceChildren();

    const filtered = displayedItems.filter(item =>
        originalName(item.name)
            .toLowerCase()
            .includes(query)
    );

    if (!filtered.length) {
        container.textContent =
            "No matching files or folders.";
        return;
    }

    filtered.forEach(item => {
        const isFolder = item.id == null;

        const row = document.createElement("div");
        row.className = "file";

        const info = document.createElement("span");

        const displayName = isFolder
            ? item.name
            : originalName(item.name);

        info.textContent =
            (isFolder ? "📁 " : "📄 ") +
            displayName +
            (isFolder
                ? ""
                : " (" +
                  formatSize(item.metadata?.size) +
                  ")");

        const actions = document.createElement("span");

        const openButton = document.createElement("button");
        openButton.type = "button";

        openButton.textContent =
            isFolder ? "Open" : "Download";

        openButton.addEventListener("click", () => {
            if (isFolder) {
                currentPath += item.name + "/";
                $("searchInput").value = "";
                loadFiles();
            } else {
                downloadFile(
                    currentPath + item.name,
                    displayName
                );
            }
        });

        actions.appendChild(openButton);

        if (!isFolder) {
            const deleteButton =
                document.createElement("button");

            deleteButton.type = "button";
            deleteButton.textContent = "Delete";
            deleteButton.style.background = "#c62828";
            deleteButton.style.marginLeft = "8px";

            deleteButton.addEventListener("click", () => {
                deleteFile(
                    currentPath + item.name,
                    displayName
                );
            });

            actions.appendChild(deleteButton);
        }

        row.append(info, actions);
        container.appendChild(row);
    });
}

// =====================================
// DOWNLOAD FILE
// =====================================

async function downloadFile(path, name) {
    try {
        status("Preparing download: " + name);

        const { data, error } = await db.storage
            .from(BUCKET)
            .download(path);

        if (error) throw error;

        const url = URL.createObjectURL(data);
        const link = document.createElement("a");

        link.href = url;
        link.download = name;

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(
            () => URL.revokeObjectURL(url),
            60000
        );

        status("Download started: " + name);

    } catch (error) {
        status("Download failed: " + error.message);
    }
}

// =====================================
// DELETE FILE
// =====================================

async function deleteFile(path, name) {
    const confirmed = confirm(
        `Permanently delete "${name}"?\n\nThis cannot be undone.`
    );

    if (!confirmed) return;

    try {
        status("Deleting: " + name);

        const { data, error } = await db.storage
            .from(BUCKET)
            .remove([path]);

        if (error) throw error;

        if (!data || data.length === 0) {
            throw new Error(
                "File deletion was not confirmed by Supabase."
            );
        }

        status("File deleted: " + name);

        await loadFiles();

    } catch (error) {
        status("Delete failed: " + error.message);
    }
}

// =====================================
// STORAGE DASHBOARD
// =====================================

async function updateStats() {
    try {
        let count = 0;
        let total = 0;

        async function scan(path, depth = 0) {
            if (depth > 20) {
                throw new Error(
                    "Folder nesting limit reached."
                );
            }

            const items = await listAll(path);

            for (const item of items) {
                if (item.id == null) {
                    await scan(
                        path + item.name + "/",
                        depth + 1
                    );
                } else if (item.name !== ".keep") {
                    count++;
                    total += Number(
                        item.metadata?.size || 0
                    );
                }
            }
        }

        await scan("");

        $("storageStats").textContent =
            `${count} files | ${formatSize(total)} stored`;

    } catch (error) {
        $("storageStats").textContent =
            "Storage information unavailable: " +
            error.message;
    }
}

// =====================================
// BUTTON EVENTS
// =====================================

$("uploadBtn").addEventListener(
    "click",
    uploadFiles
);

$("createFolderBtn").addEventListener(
    "click",
    createFolder
);

$("refreshBtn").addEventListener(
    "click",
    loadFiles
);

$("searchInput").addEventListener(
    "input",
    renderFiles
);

$("backBtn").addEventListener(
    "click",
    () => {
        const parts = currentPath
            .replace(/\/$/, "")
            .split("/");

        parts.pop();

        currentPath = parts.length
            ? parts.join("/") + "/"
            : "";

        $("searchInput").value = "";

        loadFiles();
    }
);

// =====================================
// INITIALIZE APPLICATION
// =====================================

async function initialize() {
    try {
        const { data, error } =
            await db.auth.getSession();

        if (error) throw error;

        await showSession(data.session);

    } catch (error) {
        status(
            "Initialization failed: " + error.message
        );

        $("loginSection").hidden = false;
        $("vaultSection").hidden = true;
    }
}

initialize();
