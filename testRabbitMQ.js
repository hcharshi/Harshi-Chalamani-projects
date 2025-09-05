const amqp = require('amqplib');

async function test() {
  const conn = await amqp.connect('amqp://localhost:5672');
  const channel = await conn.createChannel();
 
  await channel.assertQueue('api_requests');
 
  channel.consume('api_requests', (msg) => {
    console.log('Received:', JSON.parse(msg.content.toString()));
    channel.ack(msg);
  });
 
  console.log('Consumer listening...');
}
