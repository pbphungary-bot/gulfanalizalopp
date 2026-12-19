"""Shared shape of one drill in the source files. See tools/make_drills.py.

D(id, tags, needs, minutes, sets, reps, unit, nums, en, hu)
  tags   fault or pattern ids from src/domain/types.ts
  needs  'range' | 'putting' | 'short' | 'none'
  unit   'balls' | 'reps'
  nums   None, or (metric dict, imperial dict); placeholders {a} {b} ... plus {u} long unit and {s} short unit
  en, hu (name, goal, [steps...], rule, setup)
"""
def D(id, tags, needs, minutes, sets, reps, unit, nums, en, hu):
    return dict(id=id, tags=tags, needs=needs, minutes=minutes, sets=sets, reps=reps, unit=unit, nums=nums, en=en, hu=hu)
