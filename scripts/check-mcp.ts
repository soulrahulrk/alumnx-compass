import { connect } from "../lib/jobs";
async function check() {
  const { client, tools } = await connect();
  console.log(tools.map((t) => [t.name, JSON.stringify(t.inputSchema)]));
  await client.close();
}
check().catch(() => {
  console.error("Cannot connect to Alumnx MCP");
  process.exitCode = 1;
});
