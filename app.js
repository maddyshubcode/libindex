const SUPABASE_URL =
"https://ltajlxkvsowrzdjnnvzt.supabase.co";

const SUPABASE_KEY =
"sb_publishable_-XaVML2xfH619BDL7ADaaw_pcPP-wrq";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const fileInput = document.getElementById("fileInput");
const fileList = document.getElementById("fileList");
const statusText = document.getElementById("status");
const uploadBtn = document.getElementById("uploadBtn");

function showStatus(message) {
    statusText.textContent = message;
}

async function uploadFile() {
    const file = fileInput.files[0];

    if (!file) {
        showStatus("Please select a file first.");
        return;
    }

    uploadBtn.disabled = true;
    showStatus("Uploading file...");

    try {
        const filename =
            crypto.randomUUID() + "_" + file.name;

        const { error } = await supabaseClient.storage
            .from("files")
            .upload(filename, file);

        if (error) throw error;

        showStatus("✅ Upload successful: " + file.name);
        fileInput.value = "";

        await loadFiles();

    } catch (error) {
        showStatus("Upload failed: " + error.message);
    } finally {
        uploadBtn.disabled = false;
    }
}

async function loadFiles() {
    fileList.textContent = "Loading files...";

    try {
        const { data, error } = await supabaseClient.storage
            .from("files")
            .list("", {
                limit: 100,
                sortBy: {
                    column: "created_at",
                    order: "desc"
                }
            });

        if (error) throw error;

        fileList.replaceChildren();

        const files = (data || []).filter(
            file => file.id !== null
        );

        if (files.length === 0) {
            fileList.textContent = "No files uploaded yet.";
            return;
        }

        files.forEach(file => {
            const row = document.createElement("div");
            row.className = "file";

            const name = document.createElement("span");
            name.textContent = file.name;

            const link = document.createElement("a");
            link.textContent = "Download";
            link.href = "#";

            link.addEventListener("click", async event => {
                event.preventDefault();
                showStatus("Preparing download...");

                try {
                    const { data, error } =
                        await supabaseClient.storage
                            .from("files")
                            .download(file.name);

                    if (error) throw error;

                    const url = URL.createObjectURL(data);
                    const anchor = document.createElement("a");

                    anchor.href = url;
                    anchor.download = file.name;
                    document.body.appendChild(anchor);
                    anchor.click();
                    anchor.remove();

                    setTimeout(() => URL.revokeObjectURL(url), 60000);
                    showStatus("Download started.");
                } catch (error) {
                    showStatus("Download failed: " + error.message);
                }
            });

            row.append(name, link);
            fileList.appendChild(row);
        });

    } catch (error) {
        fileList.textContent =
            "Could not load files: " + error.message;
    }
}

uploadBtn.addEventListener("click", uploadFile);

document.getElementById("refreshBtn")
    .addEventListener("click", loadFiles);

loadFiles();
