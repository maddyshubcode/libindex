<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>My File Vault</title>

<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>

<style>
body{
font-family:Arial,sans-serif;
background:#f4f4f4;
margin:0;
padding:20px;
}

.container{
max-width:900px;
background:white;
padding:20px;
border-radius:10px;
margin:auto;
}

h1{
text-align:center;
}

input[type="file"]{
margin-right:10px;
}

button{
padding:8px 15px;
background:#0078d7;
color:white;
border:none;
border-radius:5px;
cursor:pointer;
}

.file{
display:flex;
justify-content:space-between;
padding:10px;
border-bottom:1px solid #ddd;
}
</style>
</head>

<body>

<div class="container">

<h1>My File Vault</h1>

<input type="file" id="fileInput">
<button onclick="uploadFile()">Upload</button>

<hr>

<h3>Stored Files</h3>

<div id="fileList"></div>

</div>

<script>

const SUPABASE_URL = "https://ltajlxkvsowrzdjnnvzt.supabase.co/rest/v1/";
const SUPABASE_KEY = "sb_publishable_-XaVML2xfH619BDL7ADaaw_pcPP-wrq";

const supabase = window.supabase.createClient(
SUPABASE_URL,
SUPABASE_KEY
);

async function uploadFile(){

const file =
document.getElementById('fileInput').files[0];

if(!file){
alert("Select a file first");
return;
}

const filename =
Date.now() + "_" + file.name;

const {error} =
await supabase.storage
.from('files')
.upload(filename,file);

if(error){
alert(error.message);
return;
}

alert("Upload successful");

loadFiles();

}

async function loadFiles(){

const {data,error} =
await supabase.storage
.from('files')
.list('',{
limit:100
});

if(error){
console.log(error);
return;
}

const container =
document.getElementById('fileList');

container.innerHTML='';

data.forEach(file=>{

const {data:urlData} =
supabase.storage
.from('files')
.getPublicUrl(file.name);

container.innerHTML += `
<div class="file">

<span>${file.name}</span>

<a href="${urlData.publicUrl}"
download>
Download
</a>

</div>
`;

});

}

loadFiles();

</script>

</body>
</html>
