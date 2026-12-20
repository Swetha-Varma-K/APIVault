export const cleanupMongoTestServer = async ({ disconnect, stop }) => {
  const errors = [];

  try {
    await disconnect();
  } catch (error) {
    errors.push(error);
  }

  try {
    await stop();
  } catch (error) {
    errors.push(error);
  }

  if (errors.length === 1) {
    throw errors[0];
  }
  if (errors.length > 1) {
    throw new AggregateError(errors, 'MongoDB test cleanup failed');
  }
};
