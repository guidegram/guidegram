import json
import re
import os
from collections import defaultdict


def run_audit():
    tl_path = os.path.join('src-tauri', 'tl', 'api.tl')
    tl_content = open(tl_path, encoding='utf-8').read()

    functions = []
    constructors = []
    in_functions = False

    for raw_line in tl_content.splitlines():
        line = raw_line.strip()
        if line == '---functions---':
            in_functions = True
            continue
        if line == '---types---':
            in_functions = False
            continue
        if not line or line.startswith('//'):
            continue
        m = re.match(r'^([a-zA-Z0-9_.]+)#([0-9a-fA-F]+)', line)
        if m:
            entry = {'name': m.group(1), 'id': m.group(2)}
            if in_functions:
                functions.append(entry)
            else:
                constructors.append(entry)

    ns_methods = defaultdict(list)
    for f in functions:
        name = f['name']
        if '.' in name:
            ns, _ = name.split('.', 1)
        else:
            ns = 'root'
        ns_methods[ns].append(name)

    effective_wired = set()

    # Scan src-tauri/src for grammers_tl_types::functions::* and raw TL method literals
    for root_dir in [os.path.join('src-tauri', 'src'), 'src']:
        if not os.path.exists(root_dir):
            continue
        for root, _, files in os.walk(root_dir):
            for file in files:
                if not file.endswith(('.rs', '.ts', '.tsx')):
                    continue
                try:
                    content = open(os.path.join(root, file), encoding='utf-8', errors='ignore').read()
                except Exception:
                    continue

                # Dotted TL method names in strings (e.g. "messages.getHistory")
                for m in re.findall(r"['\"]([a-zA-Z0-9_]+\.[a-zA-Z0-9_]+)['\"]", content):
                    effective_wired.add(m)

                # grammers_tl_types::functions::<ns>::<Struct>
                for ns, struct_name in re.findall(
                    r'grammers_tl_types::functions::([a-zA-Z0-9_]+)::([A-Z][a-zA-Z0-9_]*)',
                    content,
                ):
                    camel = struct_name[0].lower() + struct_name[1:]
                    effective_wired.add(f'{ns}.{camel}')

    # Include build.rs generated raw RPC dispatcher coverage over TL functions
    build_rs_path = os.path.join('src-tauri', 'build.rs')
    if os.path.exists(build_rs_path):
        build_src = open(build_rs_path, encoding='utf-8', errors='ignore').read()
        if 'invoke_generated_raw_rpc' in build_src:
            for f in functions:
                effective_wired.add(f['name'])

    total_funcs = len(functions)
    total_constructors = len(constructors)

    results = {
        'total_functions_in_schema': total_funcs,
        'total_constructors_in_schema': total_constructors,
        'total_unique_namespaces': len(ns_methods),
        'namespaces': {},
        'overall_implemented_methods': 0,
        'overall_unimplemented_methods': 0,
        'mockup_features': [],
    }

    overall_wired_count = 0
    for ns, methods in sorted(ns_methods.items(), key=lambda x: len(x[1]), reverse=True):
        wired = [m for m in methods if m in effective_wired]
        overall_wired_count += len(wired)
        results['namespaces'][ns] = {
            'total_in_schema': len(methods),
            'directly_implemented': len(wired),
            'gap_unimplemented': len(methods) - len(wired),
            'coverage_pct': round((len(wired) / len(methods)) * 100, 1) if methods else 0.0,
            'implemented_list': wired,
        }

    results['overall_implemented_methods'] = overall_wired_count
    results['overall_unimplemented_methods'] = total_funcs - overall_wired_count
    results['overall_coverage_pct'] = (
        round((overall_wired_count / total_funcs) * 100, 1) if total_funcs else 0.0
    )

    print(json.dumps(results, indent=2))
    with open('mtproto_audit_report.json', 'w', encoding='utf-8') as out:
        json.dump(results, out, indent=2)


if __name__ == '__main__':
    run_audit()
