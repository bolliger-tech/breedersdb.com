# Analyze your data with Claude

You can connect [Claude](https://claude.ai) to your BreedersDB and ask questions in your own words, for example:

- Which cultivars have the best resistance to apple scab?
- Which mother cultivars give offspring with good scab resistance?
- How do the attributions of this year compare with last year?

Claude can read your data, but it cannot change anything through this connection.

## Before you connect

- **Your data goes to Anthropic**, the company behind Claude. Claude can read everything that you can see in BreedersDB. This includes the names of authors, the email addresses of users, and photos. Make sure that this is acceptable for your organization.
- **Keep your personal access token secret.** Claude uses it only for reading. But anyone who has the token can also change data through the GraphQL API of BreedersDB. Set an expiry date.
- **On the Team and Enterprise plans of Claude, all members share one token.** They all read BreedersDB as the user who created it. An owner of the organization must add the connector.

## Connect claude.ai or Claude Desktop

1. In BreedersDB, open **More** > **Access Control** > **Personal Access Tokens** in the menu. Create a token with an expiry date and copy it. It is shown only once.
2. In Claude, open the [connectors](https://claude.ai/customize/connectors) and select **Add**, then **Add custom connector**. On a Team or Enterprise plan, an owner does this in the [organization settings](https://claude.ai/admin-settings/connectors).
3. Enter the URL of your BreedersDB followed by `/api/mcp`, for example `https://example.breedersdb.com/api/mcp`.
4. Enter the token. Claude shows one of these forms:

   | The dialog offers   | What to enter                                                                                                                                         |
   | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
   | **API key**         | Choose it, enter the token and send it as **Authorization: Bearer**                                                                                   |
   | **Request headers** | Add the header `authorization` with the value `Bearer `, followed by the token. The word `Bearer` and the space are required. Choose no other sign-in |

5. Select **Add**, start a new chat and ask your question.

The [documentation of Claude](https://claude.com/docs/connectors/custom/remote-mcp) describes the dialog in detail.

## Connect Claude Code

```bash
claude mcp add --transport http breedersdb https://example.breedersdb.com/api/mcp \
  --header "Authorization: Bearer YOUR_TOKEN"
```

For the local development stack, use `http://localhost/api/mcp`. Only Claude Code can reach it. claude.ai and Claude Desktop connect from the servers of Anthropic.

## Get good answers

- Say which attributes matter, and whether a high rating is good or bad. BreedersDB does not store this, so Claude has to ask or conclude it from the description and the legend.
- Check which attributes, period and weights Claude used, and how many values are behind a mean.

## Disconnect

Delete the token in BreedersDB. Claude then loses its access immediately. You can also remove the connector in Claude.

## Problems

| Problem                                           | Solution                                                                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Claude reports "Unauthorized" or error 401        | The token is missing, wrong, expired or deleted. Create a new one, remove the connector in Claude and add it again             |
| Claude reports "Service Unavailable" or error 503 | BreedersDB is temporarily not available. Your token may still be valid. Try again later                                        |
| Claude cannot find an attribute                   | Tell Claude the exact name of the attribute                                                                                    |
| Claude says that a result is too large            | Claude normally fetches it in pages by itself. If it does not, ask it to do so, or limit the question, for example to one year |
