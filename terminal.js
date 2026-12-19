(() => {
    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.className = 'terminal-launcher';
    launcher.setAttribute('aria-haspopup', 'dialog');
    launcher.innerHTML = '<span aria-hidden="true">&gt;_</span> Terminal';
    document.body.append(launcher);

    const dialog = document.createElement('dialog');
    dialog.className = 'portfolio-terminal';
    dialog.setAttribute('aria-labelledby', 'terminal-title');
    const prompt = '<span class="terminal-user">guest</span><span class="terminal-path">~</span><b>❯</b>';
    dialog.innerHTML = `
        <header class="terminal-bar">
            <span id="terminal-title"><b aria-hidden="true">&gt;_</b> aaryan.sh <span> / portfolio</span></span>
            <button type="button" class="terminal-exit">Exit terminal <kbd>Esc</kbd></button>
        </header>
        <div class="terminal-scroll" tabindex="0" aria-label="Terminal output">
            <div class="terminal-sheet">
                <div class="terminal-intro">
                    <pre aria-hidden="true"> ████   ████  █████  ██  ██  ████  ██   ██
██  ██ ██  ██ ██  ██  ████  ██  ██ ███  ██
██████ ██████ █████    ██   ██████ ██ █ ██
██  ██ ██  ██ ██  ██   ██   ██  ██ ██  ███
██  ██ ██  ██ ██  ██   ██   ██  ██ ██   ██</pre>
                    <h1></h1>
                    <div class="terminal-role"></div>
                    <p>Type <button data-command="help">help</button> for all commands, or try</p>
                    <div class="terminal-shortcuts">
                        <button data-command="ls">ls</button>
                        <button data-command="cd ~/publications">cd ~/publications</button>
                        <button data-command="cat ~/about.txt">cat ~/about.txt</button>
                        <button data-command="tree ~">tree ~</button>
                    </div>
                </div>
                <div class="terminal-log" role="log" aria-label="Command history"></div>
                <form class="terminal-form">
                    <label for="terminal-command" aria-hidden="true">${prompt}</label>
                    <input id="terminal-command" aria-label="Portfolio command" type="text" autofocus
                        autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
                    <button type="submit" aria-label="Run command">Run</button>
                </form>
            </div>
        </div>
        <div class="terminal-keys"><span><kbd>Tab</kbd> complete</span>
            <span><kbd>↑ ↓</kbd> history</span><span><kbd>Ctrl L</kbd> clear</span></div>`;
    document.body.append(dialog);

    const log = dialog.querySelector('.terminal-log');
    const input = dialog.querySelector('input');
    const intro = dialog.querySelector('.terminal-intro');
    intro.querySelector('h1').textContent = document.querySelector('.profile-name').textContent;

    const bio = document.querySelector('.profile-bio').innerText.split('\n');
    intro.querySelector('.terminal-role').textContent = bio.slice(0, 2).join(' · ');

    // The same registry powers both dispatch and help.
    const commands = new Map([
        ['help', {description: 'List available commands', run: showHelp}],
        ['ls', {usage: 'ls [-la] [path]', description: 'List files and folders', run: listFiles}],
        ['cd', {usage: 'cd [path]', description: 'Change folders. Use .. to go up, ~ for home, - to go back', example: 'cd ~/publications', run: cd}],
        ['pwd', {description: 'Print the current directory', run: output => output.textContent = cwd}],
        ['cat', {usage: 'cat <file>…', description: 'Read files or get a PDF link', example: 'cat ~/about.txt', run: cat}],
        ['tree', {usage: 'tree [-a] [path]', description: 'Explore the directory tree', run: listFiles}],
        ['whoami', {description: 'Show your username', run: output => output.textContent = 'guest'}],
        ['history', {description: 'List commands from this session', run: output => {
            output.classList.add('shell-lines');
            output.textContent = history.map((line, i) => String(i + 1).padStart(3) + '  ' + line).join('\n');
        }}],
        ['echo', {usage: 'echo <text>', description: 'Print text or a shell variable', example: 'echo $PWD', run: (output, args) => {
            const variables = {PWD: cwd, HOME: '/', USER: 'guest'};
            output.textContent = args.join(' ').replace(/^(['"])(.*)\1$/, '$2')
                .replace(/\$(PWD|HOME|USER)\b/g, (_, key) => variables[key]);
        }}],
        ['date', {description: 'Show local time', run: output => output.textContent = new Date().toString()}],
        ['neofetch', {description: 'Show a snapshot of this portfolio', run: output => {
            output.classList.add('shell-lines');
            output.textContent = [
                'guest@aaryan.sh',
                '───────────────',
                'Profile   ' + intro.querySelector('h1').textContent,
                'Role      ' + bio[0],
                'Campus    ' + bio[1],
                'Shell     aaryan.sh',
                'Display   ' + window.innerWidth + ' × ' + window.innerHeight
            ].join('\n');
            const colors = document.createElement('div');
            colors.className = 'shell-palette';
            output.append(colors);
        }}],
        ['home', {description: 'Read the complete homepage', page: 'index.html', selector: 'main > *'}],
        ['about', {description: 'Read my biography', page: 'index.html', selector: '#about'}],
        ['interests', {description: 'Explore my research interests', page: 'index.html', selector: '#interests, #interests + p'}],
        ['news', {description: 'Read recent updates', page: 'index.html', selector: '#news'}],
        ['publications', {description: 'Browse papers and resources', page: 'publications.html'}],
        ['experience', {description: 'Show my research and work history', page: 'experience.html'}],
        ['teaching', {description: 'List courses and teaching roles', page: 'teaching.html'}],
        ['talks', {description: 'Find presentations and slides', page: 'talks.html'}],
        ['services', {description: 'Show academic service', page: 'services.html'}],
        ['contact', {description: 'Find email, office and profiles', run: showContact}],
        ['cv', {description: 'Get my CV as a PDF', run: output => {
            const link = document.querySelector('nav a[href$=".pdf"]').cloneNode(true);
            link.textContent = 'Open CV (PDF)';
            link.rel = 'noopener';
            output.append(link);
        }}],
        ['clear', {description: 'Clear the screen', run: () => {
            log.replaceChildren();
            intro.hidden = true;
        }}],
        ['exit', {description: 'Return to the portfolio', run: () => dialog.close()}]
    ]);

    // A read-only virtual filesystem. Only registered portfolio sections can be opened.
    const files = new Map([['/', {directory: true}]]);
    function addFile(path, section, selector) {
        const command = commands.get(section);
        files.set(path, {section, ...command, selector: selector || command.selector});
    }
    for (const section of ['about', 'interests', 'news', 'contact']) {
        addFile('/' + section + '.txt', section);
    }
    addFile('/cv.pdf', 'cv');
    for (const section of ['publications', 'experience', 'teaching', 'talks', 'services']) {
        files.set('/' + section, {directory: true});
        addFile('/' + section + '/readme.txt', section);
    }
    for (const [section, names] of [
        ['publications', ['darts', 'merge-now', 'genie', 'poster']],
        ['experience', ['twente', 'servicenow', 'iiit-h', 'cstar']]
    ]) {
        for (const name of names) {
            addFile('/' + section + '/' + name + '.txt', section, '[data-file="' + name + '"]');
        }
    }
    for (const [path, href] of [
        ['/talks/slides.pdf', 'ResearchFestPresentation.pdf'],
        ['/publications/poster.pdf', 'poster.pdf'],
        ['/publications/dwt.html', 'IDWT_with_MCS-bandwidth.html']
    ]) {
        files.set(path, {run(output) {
            const link = document.createElement('a');
            link.href = href;
            link.target = '_blank';
            link.rel = 'noopener';
            link.textContent = 'Open ' + href;
            output.append(link);
        }});
    }
    files.set('/.secret', {run(output) {
        output.textContent = '  /\\_/\\\n ( o.o )   You found the peer reviewer.\n  > ^ <    “Please add more cat examples.”';
    }});

    let cwd = '/';
    let previous;
    const pathLabel = dialog.querySelector('.terminal-form .terminal-path');
    function changeDirectory(path) {
        previous = cwd;
        cwd = path;
        pathLabel.textContent = path === '/' ? '~' : '~' + path;
    }

    function resolve(raw) {
        const path = raw.toLowerCase().replace(/^~(?=\/|$)/, '/');
        let current = path.startsWith('/') ? '/' : cwd;
        for (const part of path.split('/')) {
            if (!files.get(current).directory) throw new Error(raw + ': Not a directory');
            if (!part || part === '.') continue;
            if (part === '..') {
                current = current.slice(0, current.lastIndexOf('/')) || '/';
            } else {
                current = (current === '/' ? '' : current) + '/' + part;
                if (!files.has(current)) throw new Error(raw + ': No such file or directory');
            }
        }
        return current;
    }

    function children(path, hidden) {
        const prefix = path === '/' ? '/' : path + '/';
        return [...files.keys()].filter(key => {
            const name = key.slice(prefix.length);
            return key.startsWith(prefix) && name && !name.includes('/') && (hidden || !name.startsWith('.'));
        }).sort();
    }

    function fileButton(path) {
        const directory = files.get(path).directory;
        const button = document.createElement('button');
        button.dataset.command = (directory ? 'cd ' : 'cat ') + path;
        button.className = directory ? 'shell-directory' : 'shell-file';
        button.textContent = path.split('/').pop() + (directory ? '/' : '');
        return button;
    }

    function listFiles(output, args, name) {
        const flags = args.filter(arg => arg.startsWith('-')).join('');
        const paths = args.filter(arg => !arg.startsWith('-'));
        if (/[^al-]/.test(flags) || paths.length > 1) throw new Error('Usage: ' + commands.get(name).usage);
        const path = resolve(paths[0] || '.');
        if (!files.get(path).directory) {
            output.append(fileButton(path));
            return;
        }
        const tree = name === 'tree';
        const long = flags.includes('l');
        output.classList.add(tree || long ? 'shell-lines' : 'shell-list');
        if (tree) output.append(path + '\n');
        function list(directory, indent) {
            const entries = children(directory, flags.includes('a'));
            entries.forEach((key, index) => {
                const last = index === entries.length - 1;
                const folder = files.get(key).directory;
                if (tree) output.append(indent + (last ? '└── ' : '├── '));
                if (long) output.append(folder ? 'dr-xr-xr-x  ' : '-r--r--r--  ');
                output.append(fileButton(key));
                if (tree || long) output.append('\n');
                if (tree && folder) list(key, indent + (last ? '    ' : '│   '));
            });
        }
        list(path, '');
    }

    function cd(output, args) {
        if (args.length > 1) throw new Error('Too many arguments');
        const destination = args[0] || '~';
        if (destination === '-' && !previous) throw new Error('No previous directory');
        const path = destination === '-' ? previous : resolve(destination);
        if (!files.get(path).directory) throw new Error(destination + ': Not a directory');
        changeDirectory(path);
        if (destination === '-') output.textContent = path;
    }

    function cat(output, args) {
        if (!args.length) throw new Error('Usage: cat <file>   Try cat ~/about.txt');
        for (const arg of args) {
            const path = resolve(arg);
            const file = files.get(path);
            if (file.directory) throw new Error(arg + ': Is a directory. Try ls ' + arg);
            const part = document.createElement('div');
            output.append(part);
            if (file.page) showPage(file.section, file, part, path);
            else file.run(part);
        }
    }

    function complete(value) {
        const words = value.trimStart().toLowerCase().split(/\s+/);
        const token = words.pop();
        let options = [...commands.keys()];
        if (words.length) {
            if (!['cd', 'ls', 'cat', 'tree'].includes(words[0])) return;
            const base = token.slice(0, token.lastIndexOf('/') + 1);
            let directory;
            try {
                directory = resolve(base || '.');
            } catch {
                return;
            }
            options = children(directory, token.slice(base.length).startsWith('.'))
                .filter(path => words[0] !== 'cd' || files.get(path).directory)
                .map(path => base + path.split('/').pop() + (files.get(path).directory ? '/' : ''));
        }
        const matches = options.filter(option => option.startsWith(token));
        if (!matches.length) return;
        let common = matches[0];
        while (!matches.every(match => match.startsWith(common))) common = common.slice(0, -1);
        if (common.length > token.length) return value.slice(0, value.length - token.length) + common;
    }

    function showHelp(output) {
        const list = document.createElement('dl');
        list.className = 'terminal-help';
        for (const [name, command] of commands) {
            const term = document.createElement('dt');
            const button = document.createElement('button');
            button.dataset.command = command.example || name;
            button.textContent = command.usage || name;
            term.append(button);
            const definition = document.createElement('dd');
            definition.textContent = command.description;
            list.append(term, definition);
        }
        output.append(list);
    }

    function showContact(output) {
        output.append(document.querySelector('.profile-bio').cloneNode(true));
        const list = document.createElement('ul');
        for (const original of document.querySelectorAll('.social-links a')) {
            const link = original.cloneNode(false);
            link.textContent = original.href.startsWith('mailto:') ? original.href.slice(7) : original.textContent.trim();
            link.rel = 'noopener';
            const item = document.createElement('li');
            item.append(link);
            list.append(item);
        }
        output.append(list);
    }

    const currentPage = location.pathname.split('/').pop() || 'index.html';
    const documents = new Map([[currentPage, document]]);
    async function readPage(page) {
        if (!documents.has(page)) {
            const response = await fetch(page);
            if (!response.ok) throw new Error('Page unavailable');
            // A template keeps scripts and images inert while selecting the text and links.
            const template = document.createElement('template');
            template.innerHTML = await response.text();
            documents.set(page, template.content);
        }
        return documents.get(page);
    }

    async function showPage(name, command, output, path) {
        const fragment = path ? '#terminal-file=' + encodeURIComponent(path) : '#terminal-' + name;
        // Browsers restrict fetching sibling files when the site is opened directly from disk.
        if (location.protocol === 'file:' && command.page !== currentPage) {
            location.href = command.page + fragment;
            return;
        }
        output.textContent = 'Loading…';
        try {
            const source = await readPage(command.page);
            const content = document.createDocumentFragment();
            for (const node of source.querySelectorAll(command.selector || 'main > *')) {
                content.append(node.cloneNode(true));
            }
            if (!content.childElementCount) throw new Error('Section unavailable');
            for (const item of content.querySelectorAll('.publication-item')) {
                item.querySelector('.pub-details').append(item.querySelector('.pub-img-container'));
            }
            for (const node of content.querySelectorAll('.news-date, .pub-venue, .date-loc, .pub-img-container')) {
                node.dataset.metadata = '';
            }
            for (const image of content.querySelectorAll('img')) {
                const link = document.createElement('a');
                link.href = image.getAttribute('src');
                link.textContent = image.alt || 'View image';
                image.replaceWith(link);
            }
            for (const node of content.querySelectorAll('[style], [id], [class]')) {
                node.removeAttribute('style');
                node.removeAttribute('id');
                node.removeAttribute('class');
            }
            for (const link of content.querySelectorAll('a[href]')) {
                const destination = link.getAttribute('href');
                const pageCommand = commands.get(destination.replace(/\.html$/, ''));
                if (pageCommand && pageCommand.page === destination) {
                    link.addEventListener('click', event => {
                        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                        event.preventDefault();
                        execute(destination.replace(/\.html$/, ''));
                        input.focus();
                    });
                } else {
                    link.target = '_blank';
                    link.rel = 'noopener';
                }
            }
            output.replaceChildren(content);
            const entry = output.closest('.terminal-entry');
            if (dialog.open && entry && entry === log.lastElementChild) {
                entry.scrollIntoView({block: 'start'});
            }
        } catch {
            const link = document.createElement('a');
            link.href = command.page + fragment;
            link.textContent = 'Open this section';
            output.replaceChildren('Could not load this page. ', link);
        }
    }

    const history = [];
    let position = 0;
    let draft = '';
    function execute(value) {
        const text = value.trim();
        if (!text) return;
        history.push(text);
        position = history.length;
        draft = '';
        const [word, ...args] = text.split(/\s+/);
        const name = word.toLowerCase();
        const command = commands.get(name);
        if (name === 'exit' || name === 'clear') {
            command.run();
            return;
        }
        const entry = document.createElement('div');
        entry.className = 'terminal-entry';
        const echo = document.createElement('div');
        echo.className = 'terminal-echo';
        echo.innerHTML = prompt;
        echo.querySelector('.terminal-path').textContent = pathLabel.textContent;
        echo.append(document.createTextNode(text));
        const output = document.createElement('div');
        output.className = 'terminal-result';
        entry.append(echo, output);
        log.append(entry);
        if (!command) {
            output.textContent = word + ': command not found. Type help for available commands.';
            output.classList.add('shell-error');
        } else if (command.page) {
            showPage(name, command, output);
        } else {
            try {
                command.run(output, args, name);
            } catch (error) {
                const message = document.createElement('div');
                message.className = 'shell-error';
                message.textContent = name + ': ' + error.message;
                output.append(message);
            }
        }
        if (entry.isConnected && dialog.open) {
            entry.scrollIntoView({block: 'start'});
        }
    }

    function openTerminal() {
        dialog.showModal();
        document.documentElement.classList.add('terminal-open');
        input.focus();
    }
    launcher.addEventListener('click', openTerminal);
    dialog.addEventListener('click', event => {
        const shortcut = event.target.closest('[data-command]');
        if (shortcut) {
            input.value = '';
            input.focus({preventScroll: true});
            execute(shortcut.dataset.command);
        } else if (!event.target.closest('button, a, input') && !window.getSelection().toString()) {
            input.focus({preventScroll: true});
        }
    });
    dialog.querySelector('.terminal-exit').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
        document.documentElement.classList.remove('terminal-open');
        if (location.hash.startsWith('#terminal-')) {
            window.history.replaceState(null, '', location.pathname + location.search);
        }
        launcher.focus({preventScroll: true});
    });
    dialog.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const value = input.value;
        input.value = '';
        input.focus();
        execute(value);
    });
    input.addEventListener('keydown', event => {
        if (event.ctrlKey && event.key.toLowerCase() === 'l') {
            event.preventDefault();
            execute('clear');
            return;
        }
        if (event.key === 'Tab' && !event.shiftKey && input.value.trim()) {
            const completion = complete(input.value);
            if (completion) {
                event.preventDefault();
                input.value = completion;
            }
            return;
        }
        if (!['ArrowUp', 'ArrowDown'].includes(event.key) || !history.length) return;
        event.preventDefault();
        if (position === history.length) draft = input.value;
        position = Math.max(0, Math.min(history.length, position + (event.key === 'ArrowUp' ? -1 : 1)));
        input.value = position === history.length ? draft : history[position];
        input.setSelectionRange(input.value.length, input.value.length);
    });

    const initial = location.hash.slice('#terminal-'.length);
    const filePath = new URLSearchParams(location.hash.slice(1)).get('terminal-file');
    if (files.get(filePath)?.page === currentPage) {
        changeDirectory(filePath.slice(0, filePath.lastIndexOf('/')) || '/');
        openTerminal();
        execute('cat ' + filePath);
    } else if (location.hash.startsWith('#terminal-') && commands.get(initial)?.page === currentPage) {
        openTerminal();
        execute(initial);
    }
})();
