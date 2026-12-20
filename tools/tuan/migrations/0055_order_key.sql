-- New client_key values are key:digest. The key alphabet excludes ':'.
-- Keep the key alone unique even for simultaneous different requests and legacy bare keys.
CREATE UNIQUE INDEX orders_request_key ON orders (
  offer_id, substr(client_key, 1, instr(client_key || ':', ':') - 1)
);
