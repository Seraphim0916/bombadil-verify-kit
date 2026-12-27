---- MODULE Observed ----
Trace == <<
  [seq |-> 1, event |-> "open", count |-> 0],
  [seq |-> 2, event |-> "add", count |-> 1],
  [seq |-> 3, event |-> "add", count |-> 2],
  [seq |-> 4, event |-> "add", count |-> 3],
  [seq |-> 5, event |-> "reset", count |-> 0],
  [seq |-> 6, event |-> "finish", count |-> 0]
>>
====
