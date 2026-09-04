'use client';

import React, { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@slatebase/ui';

export const CodePlayground: React.FC = () => {
  const [lang, setLang] = useState<'typescript' | 'python' | 'flutter' | 'curl'>('typescript');
  const [feature, setFeature] = useState<'database' | 'auth' | 'storage' | 'realtime'>('database');
  const [copied, setCopied] = useState(false);

  const snippets: Record<string, Record<string, string>> = {
    typescript: {
      database: `import { Client, Databases, Query } from 'appwrite';

const client = new Client()
  .setEndpoint('https://acme-api.slatebase.dev/v1')
  .setProject('acme-mobile-core');

const databases = new Databases(client);

// Query documents with indexing and sub-15ms response
const response = await databases.listDocuments(
  'default',
  'users',
  [
    Query.equal('role', 'founder'),
    Query.orderDesc('createdAt'),
    Query.limit(10)
  ]
);

console.log('Results:', response.documents);`,
      auth: `import { Client, Account, ID } from 'appwrite';

const client = new Client()
  .setEndpoint('https://acme-api.slatebase.dev/v1')
  .setProject('acme-mobile-core');

const account = new Account(client);

// Create user session with email magic link or password
const session = await account.createEmailPasswordSession(
  'founder@acme.com',
  'superSecretP@ssw0rd'
);

console.log('Authenticated session:', session.$id);`,
      storage: `import { Client, Storage, ID } from 'appwrite';

const client = new Client()
  .setEndpoint('https://acme-api.slatebase.dev/v1')
  .setProject('acme-mobile-core');

const storage = new Storage(client);

// Direct file upload to S3-compatible wholesale bucket
const file = await storage.createFile(
  'assets',
  ID.unique(),
  document.getElementById('file-uploader').files[0]
);

console.log('File uploaded:', file.$id);`,
      realtime: `import { Client } from 'appwrite';

const client = new Client()
  .setEndpoint('https://acme-api.slatebase.dev/v1')
  .setProject('acme-mobile-core');

// Subscribe to real-time database changes over isolated WebSocket
client.subscribe('databases.default.collections.orders.documents', (response) => {
  console.log('Realtime event received:', response.payload);
});`,
    },
    python: {
      database: `from appwrite.client import Client
from appwrite.services.databases import Databases
from appwrite.query import Query

client = Client()
client.set_endpoint('https://acme-api.slatebase.dev/v1')
client.set_project('acme-mobile-core')
client.set_key('sb_live_9f83a7c1b5204d88e2a198c0b7849e21')

databases = Databases(client)

# High-performance server-side query
result = databases.list_documents(
    database_id='default',
    collection_id='users',
    queries=[Query.equal('role', 'founder'), Query.limit(10)]
)

print(f"Total documents: {result['total']}")`,
      auth: `from appwrite.client import Client
from appwrite.services.users import Users
from appwrite.id import ID

client = Client()
client.set_endpoint('https://acme-api.slatebase.dev/v1')
client.set_project('acme-mobile-core')
client.set_key('sb_live_9f83a7c1b5204d88e2a198c0b7849e21')

users = Users(client)
user = users.create(
    user_id=ID.unique(),
    email='alex@acme.dev',
    password='ComplexPassword123'
)
print("Created user:", user['$id'])`,
      storage: `from appwrite.client import Client
from appwrite.services.storage import Storage
from appwrite.input_file import InputFile

client = Client()
client.set_endpoint('https://acme-api.slatebase.dev/v1')
client.set_project('acme-mobile-core')
client.set_key('sb_live_9f83a7c1b5204d88e2a198c0b7849e21')

storage = Storage(client)
result = storage.create_file(
    bucket_id='backups',
    file_id='db-export-today',
    file=InputFile.from_path('./backup.tar.gz')
)
print("Backup stored:", result['$id'])`,
      realtime: `# Python serverless event subscriber
# Slatebase triggers your functions instantly on change events
def handle_event(event):
    print("Received real-time trigger payload:", event.data)`,
    },
    flutter: {
      database: `import 'package:appwrite/appwrite.dart';

final client = Client()
  ..setEndpoint('https://acme-api.slatebase.dev/v1')
  ..setProject('acme-mobile-core');

final databases = Databases(client);

// Fetch documents directly in Flutter widget
final result = await databases.listDocuments(
  databaseId: 'default',
  collectionId: 'users',
  queries: [Query.equal('role', 'founder')],
);`,
      auth: `import 'package:appwrite/appwrite.dart';

final client = Client()
  ..setEndpoint('https://acme-api.slatebase.dev/v1')
  ..setProject('acme-mobile-core');

final account = Account(client);

// Native OAuth or email sign in
final session = await account.createOAuth2Session(
  provider: OAuthProvider.github,
);`,
      storage: `import 'package:appwrite/appwrite.dart';

final storage = Storage(client);

final file = await storage.createFile(
  bucketId: 'avatars',
  fileId: ID.unique(),
  file: InputFile.fromPath(path: './avatar.jpg'),
);`,
      realtime: `final realtime = Realtime(client);

// Live stream in Flutter
final subscription = realtime.subscribe(['databases.default.collections.orders.documents']);
subscription.stream.listen((response) {
  print('Realtime update: \${response.payload}');
});`,
    },
    curl: {
      database: `curl -X GET 'https://acme-api.slatebase.dev/v1/databases/default/collections/users/documents' \\
  -H 'X-Appwrite-Project: acme-mobile-core' \\
  -H 'X-Appwrite-Key: sb_live_9f83a7c1b5204d88e2a198c0b7849e21' \\
  -H 'Content-Type: application/json'`,
      auth: `curl -X POST 'https://acme-api.slatebase.dev/v1/account/sessions/email' \\
  -H 'X-Appwrite-Project: acme-mobile-core' \\
  -H 'Content-Type: application/json' \\
  -d '{"email":"founder@acme.com","password":"superSecretP@ssw0rd"}'`,
      storage: `curl -X POST 'https://acme-api.slatebase.dev/v1/storage/buckets/assets/files' \\
  -H 'X-Appwrite-Project: acme-mobile-core' \\
  -H 'X-Appwrite-Key: sb_live_9f83a7c1b5204d88e2a198c0b7849e21' \\
  -F 'fileId=unique()' \\
  -F 'file=@./image.png'`,
      realtime: `# Websocket upgrade endpoint
wscat -c 'wss://acme-api.slatebase.dev/v1/realtime?project=acme-mobile-core&channels[]=documents'`,
    },
  };

  const currentCode = snippets[lang]?.[feature] || '';

  const handleCopy = () => {
    navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full rounded-2xl bg-[#0F0F13] border border-white/[0.08] overflow-hidden shadow-2xl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-3 border-b border-white/[0.06] bg-[#121217] gap-3">
        {/* Feature Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(['database', 'auth', 'storage', 'realtime'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFeature(f)}
              className={`px-3 py-1 text-xs rounded-md font-medium transition-all ${
                feature === f
                  ? 'bg-zinc-800 text-white border border-white/10'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        {/* Language Tabs & Copy */}
        <div className="flex items-center gap-3 self-end sm:self-auto">
          <div className="flex items-center bg-zinc-900/80 p-0.5 rounded-lg border border-white/10 text-xs">
            {(['typescript', 'python', 'flutter', 'curl'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`px-2.5 py-0.5 rounded-md font-mono text-[11px] transition-all ${
                  lang === l ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {l === 'typescript' ? 'TS' : l.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            onClick={handleCopy}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors border border-white/10"
            title="Copy Code"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Code Editor Body */}
      <div className="p-4 sm:p-6 overflow-x-auto bg-[#0A0A0C]">
        <pre className="text-xs sm:text-sm font-mono text-zinc-300 leading-relaxed">
          <code>{currentCode}</code>
        </pre>
      </div>

      {/* Footer bar */}
      <div className="px-4 py-2 bg-[#121217] border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500 font-mono">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Tenant Endpoint: https://acme-api.slatebase.dev/v1</span>
        </div>
        <span>100% Appwrite SDK Compatible</span>
      </div>
    </div>
  );
};
