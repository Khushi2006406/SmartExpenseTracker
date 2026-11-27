
import http from "node:http";
import {
  DynamoDBClient
} from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand,
  UpdateCommand,
  DeleteCommand
} from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({ region: "us-east-1" });
const db = DynamoDBDocumentClient.from(client);

const TABLE_NAME = "SmartExpenseTracker";

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(200);
    return res.end();
  }

  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };

  try {
    const url = new URL(req.url, "http://localhost");
    const parts = url.pathname.split("/").filter(Boolean);

    if (url.pathname === "/api/expenses" && req.method === "GET") {
      const result = await db.send(
        new ScanCommand({ TableName: TABLE_NAME })
      );
      return send(200, result.Items || []);
    }

    if (url.pathname === "/api/expenses" && req.method === "POST") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const expense = JSON.parse(body);

      expense.expenseId = crypto.randomUUID();

      await db.send(new PutCommand({
        TableName: TABLE_NAME,
        Item: expense
      }));

      return send(201, expense);
    }

    if (parts[0] === "api" && parts[1] === "expenses" && parts[2]) {
      const expenseId = parts[2];

      if (req.method === "DELETE") {
        await db.send(new DeleteCommand({
          TableName: TABLE_NAME,
          Key: { expenseId }
        }));
        return send(200, { message: "Expense deleted" });
      }

      if (req.method === "PUT") {
        let body = "";
        for await (const chunk of req) body += chunk;
        const data = JSON.parse(body);

        await db.send(new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { expenseId },
          UpdateExpression:
            "SET #title = :title, #amount = :amount, #category = :category, #date = :date, #paymentMethod = :paymentMethod",
          ExpressionAttributeNames: {
            "#title": "title",
            "#amount": "amount",
            "#category": "category",
            "#date": "date",
            "#paymentMethod": "paymentMethod"
          },
          ExpressionAttributeValues: {
            ":title": data.title,
            ":amount": Number(data.amount),
            ":category": data.category,
            ":date": data.date,
            ":paymentMethod": data.paymentMethod
          }
        }));

        return send(200, { message: "Expense updated" });
      }
    }

    return send(404, { error: "Route not found" });

  } catch (error) {
    console.error(error);
    return send(500, { error: error.message });
  }
});

const port = 3000;
server.listen(port, "0.0.0.0", () => {
  console.log(`Server running on port ${port}`);
});
