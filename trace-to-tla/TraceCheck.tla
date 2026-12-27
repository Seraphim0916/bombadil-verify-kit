---- MODULE TraceCheck ----
EXTENDS Integers, Sequences, Observed
VARIABLE i

Init == i = 1
Next == i < Len(Trace) /\ i' = i + 1

Step(a, b) ==
    /\ a.event # "finish"
    /\ CASE b.event = "add"    -> b.count = a.count + 1
         [] b.event = "reset"  -> a.count = 3 /\ b.count = 0
         [] b.event = "finish" -> b.count = a.count
         [] OTHER -> FALSE

Conforms ==
    /\ Len(Trace) >= 2
    /\ i \in 1..Len(Trace)
    /\ Trace[i].seq = i
    /\ Trace[i].count \in 0..3
    /\ IF i = 1 THEN Trace[i].event = "open" /\ Trace[i].count = 0
                 ELSE Step(Trace[i-1], Trace[i])
    /\ ((Trace[i].event = "finish") <=> (i = Len(Trace)))
====
