/// True when version [a] comes before [b]. Both look like 1.2.3.
bool isOlder(String a, String b) {
  final x = _parts(a), y = _parts(b);
  for (var i = 0; i < 3; i++) {
    if (x[i] != y[i]) return x[i] < y[i];
  }
  return false;
}

List<int> _parts(String version) {
  final numbers = version.split('.').map((p) => int.tryParse(p) ?? 0).toList();
  return [for (var i = 0; i < 3; i++) i < numbers.length ? numbers[i] : 0];
}
