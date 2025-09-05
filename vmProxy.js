const amqp = require('amqplib');
const logger = require('./utils/logger');

class VMProxy {
constructor() {
this.connection = null;
this.channel = null;
}

async connect() {
  try {
    this.connection = await amqp.connect('amqp://localhost:5672');
   
    this.channel = await this.connection.createChannel();
   
    await this.channel.assertQueue('api_requests');
    await this.channel.assertQueue('api_responses');
   
    logger.info('Connected to RabbitMQ for VM communication');
    return true;
  } catch (error) {
    logger.error('RabbitMQ connection failed', error);
    console.error('Full error:', error);
    return false;
  }
}
async sendToVM(action, data) {
try {
const correlationId = generateUuid();
const message = {
action,
data,
correlationId,
timestamp: new Date().toISOString()
};

this.channel.sendToQueue('api_requests',
Buffer.from(JSON.stringify(message))
);

logger.info('Sent request to VM', { action, correlationId });


return {
success: true,
message: 'Request sent to VM',
correlationId
};
} catch (error) {
logger.error('Failed to send to VM', error);
throw error;
}
}
}

function generateUuid() {
return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

module.exports = new VMProxy();